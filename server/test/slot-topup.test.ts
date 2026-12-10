import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { addDays, addMinutes } from "../src/lib/time.js";
import { seedDatabase } from "../src/seed/index.js";
import { topUpSlots } from "../src/services/slot-topup.js";
import { clock } from "../src/sim/clock.js";
import { resetAll } from "./helpers.js";

beforeEach(resetAll);

describe("slot top-up", () => {
  it("refills an outdated database without deleting anything, and only once", async () => {
    clock.freeze(new Date("2026-11-01T03:00:00Z"));
    await seedDatabase();
    const before = await prisma.slot.count();

    const now = new Date("2026-12-12T03:07:00Z"); // six weeks later: every seeded slot is in the past
    clock.freeze(now);
    expect(await topUpSlots()).toBeGreaterThan(0);
    expect(await topUpSlots()).toBe(0);
    expect(await prisma.slot.count()).toBeGreaterThan(before);

    for (const expert of await prisma.expert.findMany({ where: { name: { not: "" } } })) {
      const free = await prisma.slot.findMany({ where: { expertId: expert.id, status: "AVAILABLE", startAt: { gt: now } }, orderBy: { startAt: "asc" } });
      expect(free.at(-1)!.startAt.getTime(), expert.name).toBeGreaterThan(addDays(now, 12).getTime());
      for (let i = 1; i < free.length; i++) expect(free[i].startAt >= free[i - 1].endAt, expert.name).toBe(true);
      // Demo mode in tests decides whether a near slot exists; when on, it is within 2 hours.
      if (process.env.DEMO_MODE === "1") expect(free[0].startAt <= addMinutes(now, 120), expert.name).toBe(true);
    }
  });
});
