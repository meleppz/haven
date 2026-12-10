import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { createPaidBooking } from "../src/seed/index.js";
import { clock } from "../src/sim/clock.js";
import { auth, createClient, createExpert, http, resetAll } from "./helpers.js";

const START = new Date("2026-12-20T03:00:00Z");
/** `yes` answers "Ya" for the first items; item 17 (index 16) only when `urgent`. */
const answers = (yes: number, urgent = false) => Array.from({ length: 20 }, (_, i) => (i < yes || (urgent && i === 16) ? 1 : 0));

async function paid(mode: "CHAT" | "VOICE" | "VIDEO" = "VIDEO") {
  const expert = await createExpert({ modes: ["CHAT", "VOICE", "VIDEO"] });
  const client = await createClient();
  const booking = await createPaidBooking(prisma, { clientId: client.clientId, expertId: expert.id, startAt: START, mode });
  return { client, booking };
}

const submit = (token: string, id: string, body: object) => http().post(`/api/bookings/${id}/screening`).set(auth(token)).send(body);
const join = (token: string, id: string) => http().post(`/api/bookings/${id}/join`).set(auth(token));

beforeEach(async () => {
  await resetAll();
  clock.freeze(START);
});

describe("BR-23 tes awal (SRQ-20)", () => {
  it("serves 20 yes/no questions", async () => {
    const { client } = await paid();
    const res = await http().get("/api/screening").set(auth(client.token));
    expect(res.body.questions).toHaveLength(20);
    expect(res.body.options).toEqual(["Tidak", "Ya"]);
    expect(res.body.questions[res.body.urgentIndex]).toContain("mengakhiri hidup");
  });

  it.each(["CHAT", "VOICE", "VIDEO"] as const)("blocks a %s session until the test is filled", async (mode) => {
    const { client, booking } = await paid(mode);
    const blocked = await join(client.token, booking.id);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("SCREENING_REQUIRED");
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe("PAID");

    const res = await submit(client.token, booking.id, { answers: answers(7), consent: true });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ score: 7, max: 20, flagged: true, urgent: false });
    expect((await join(client.token, booking.id)).status).toBe(200);
  });

  it.each([
    [5, false],
    [6, true],
  ])("%i yes answers -> flagged %s (cut-off 6)", async (yes, flagged) => {
    const { client, booking } = await paid();
    expect((await submit(client.token, booking.id, { answers: answers(yes), consent: true })).body.flagged).toBe(flagged);
  });

  it("item 17 is urgent on its own, even below the cut-off", async () => {
    const { client, booking } = await paid();
    const res = await submit(client.token, booking.id, { answers: answers(0, true), consent: true });
    expect(res.body).toMatchObject({ score: 1, flagged: false, urgent: true });
  });

  it("needs consent and all 20 answers, only once, only by the owner", async () => {
    const { client, booking } = await paid();
    expect((await submit(client.token, booking.id, { answers: answers(0), consent: false })).status).toBe(422);
    expect((await submit(client.token, booking.id, { answers: [1, 0], consent: true })).status).toBe(422);
    expect((await submit(client.token, booking.id, { answers: Array(20).fill(2), consent: true })).status).toBe(422);
    const stranger = await createClient();
    expect((await submit(stranger.token, booking.id, { answers: answers(0), consent: true })).status).toBe(403);
    expect(await prisma.screening.count()).toBe(0);

    expect((await submit(client.token, booking.id, { answers: answers(0), consent: true })).status).toBe(201);
    expect((await submit(client.token, booking.id, { answers: answers(9), consent: true })).body.error.code).toBe("ALREADY_SCREENED");
  });

  it("is forwarded to the expert and removed with the account", async () => {
    const { client, booking } = await paid();
    await submit(client.token, booking.id, { answers: answers(12, true), consent: true });
    const profile = await http().get(`/api/sessions/${booking.id}/client-profile`).set(auth(client.token));
    expect(profile.body.screening).toMatchObject({ flagged: true, urgent: true });

    expect((await http().delete("/api/me").set(auth(client.token))).status).toBe(200);
    expect(await prisma.screening.count()).toBe(0);
  });
});
