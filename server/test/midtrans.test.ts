import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { configureMidtrans } from "../src/services/midtrans.js";
import { auth, book, createClient, createExpert, createSlot, http, resetAll } from "./helpers.js";

// A fake Midtrans sandbox: records requests and answers like the real one did on 2026-12-11.
let calls: { url: string; method: string; auth: string | null; body: Record<string, unknown> | null }[] = [];
let txStatus = "pending";
let grossAmount = "136000.00";
let down = false;

const fakeFetch = (async (url: string, init: RequestInit) => {
  if (down) throw new Error("connect ECONNREFUSED");
  const body = init.body ? JSON.parse(String(init.body)) : null;
  calls.push({ url, method: String(init.method), auth: (init.headers as Record<string, string>).authorization ?? null, body });
  const json = url.endsWith("/v2/charge")
    ? {
        status_code: "201",
        transaction_status: "pending",
        qr_string: "00020101021226620014COM.GO-JEK.WWW",
        va_numbers: [{ bank: "bca", va_number: "26473382359810122622848" }],
        actions: [
          { name: "generate-qr-code", url: "https://api.sandbox.midtrans.com/v2/qris/abc/qr-code" },
          { name: "deeplink-redirect", url: "https://simulator.sandbox.midtrans.com/v2/deeplink/detail?tref=abc" },
        ],
      }
    : { status_code: "200", transaction_status: txStatus, fraud_status: "accept", gross_amount: grossAmount };
  return new Response(JSON.stringify(json), { status: 200 });
}) as unknown as typeof fetch;

async function setup() {
  const expert = await createExpert({ tarif: 150_000 });
  const slot = await createSlot(expert.id, new Date(Date.now() + 2 * 86_400_000));
  const client = await createClient({ verified: true });
  const booking = await book(client.token, { expertId: expert.id, slotId: slot.id, mode: "VIDEO", usePromo: true });
  return { client, bookingId: booking.body.id as string };
}
const invoice = (token: string, bookingId: string, method: string) => http().post(`/api/bookings/${bookingId}/invoice`).set(auth(token)).send({ method });
const poll = (token: string, ref: string) => http().get(`/api/payments/${ref}`).set(auth(token));

beforeEach(async () => {
  await resetAll();
  calls = [];
  txStatus = "pending";
  grossAmount = "136000.00";
  down = false;
  configureMidtrans({ serverKey: "SB-Mid-server-test", baseUrl: "https://api.sandbox.midtrans.com", fetch: fakeFetch });
});
afterEach(() => configureMidtrans(null));

describe("Midtrans gateway (BR-12, S3)", () => {
  it("charges QRIS with Haven's key, the invoice ref as order id and the 15-minute expiry", async () => {
    const { client, bookingId } = await setup();
    const res = await invoice(client.token, bookingId, "QRIS");

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ gateway: "MIDTRANS", destination: "00020101021226620014COM.GO-JEK.WWW", amount: 136_000 });
    expect(res.body.simulator).toEqual({ openUrl: "https://simulator.sandbox.midtrans.com/v2/qris/index", copyText: "https://api.sandbox.midtrans.com/v2/qris/abc/qr-code" });
    expect(calls[0].auth).toBe(`Basic ${Buffer.from("SB-Mid-server-test:").toString("base64")}`);
    expect(calls[0].body).toMatchObject({
      payment_type: "qris",
      transaction_details: { order_id: res.body.invoiceRef, gross_amount: 136_000 },
      custom_expiry: { expiry_duration: 15, unit: "minute" },
    });
  });

  it("uses a BCA virtual account and GoPay; a manual bank transfer stays simulated", async () => {
    const { client, bookingId } = await setup();
    expect((await invoice(client.token, bookingId, "VIRTUAL_ACCOUNT")).body.destination).toBe("26473382359810122622848");
    expect(calls.at(-1)!.body).toMatchObject({ payment_type: "bank_transfer", bank_transfer: { bank: "bca" } });

    const ew = await invoice(client.token, bookingId, "EWALLET");
    expect(ew.body.payUrl).toContain("deeplink");
    expect(calls.at(-1)!.body).toMatchObject({ payment_type: "gopay" });

    const n = calls.length;
    const bank = await invoice(client.token, bookingId, "BANK_TRANSFER");
    expect(bank.body).toMatchObject({ gateway: "SIM", midtransAvailable: true });
    expect(calls.length).toBe(n);
  });

  it("settles the booking once Midtrans reports settlement, only once", async () => {
    const { client, bookingId } = await setup();
    const inv = await invoice(client.token, bookingId, "QRIS");

    expect((await poll(client.token, inv.body.invoiceRef)).body).toMatchObject({ status: "PENDING", bookingStatus: "AWAITING_PAYMENT" });
    txStatus = "settlement";
    expect((await poll(client.token, inv.body.invoiceRef)).body).toMatchObject({ status: "PAID", bookingStatus: "PAID" });
    await poll(client.token, inv.body.invoiceRef);
    await http().post("/api/webhooks/midtrans").send({ order_id: inv.body.invoiceRef, transaction_status: "settlement" });

    expect(await prisma.transaction.count({ where: { bookingId } })).toBe(1);
    expect(calls.filter((c) => c.url.endsWith("/status")).length).toBe(2); // a settled invoice is not asked again
  });

  it("never trusts the notification body: a forged settlement is re-verified and ignored", async () => {
    const { client, bookingId } = await setup();
    const inv = await invoice(client.token, bookingId, "QRIS");
    const res = await http().post("/api/webhooks/midtrans").send({ order_id: inv.body.invoiceRef, transaction_status: "settlement" });
    expect(res.body.processed).toBe(false);
    expect((await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).status).toBe("AWAITING_PAYMENT");
  });

  it("a settled amount that differs from the invoice does not pay the booking", async () => {
    const { client, bookingId } = await setup();
    const inv = await invoice(client.token, bookingId, "QRIS");
    txStatus = "settlement";
    grossAmount = "1000.00";
    expect((await poll(client.token, inv.body.invoiceRef)).body).toMatchObject({ status: "FAILED", bookingStatus: "AWAITING_PAYMENT" });
  });

  it.each([
    ["expire", "EXPIRED"],
    ["deny", "FAILED"],
    ["cancel", "FAILED"],
  ])("maps %s to %s without paying", async (mt, ours) => {
    const { client, bookingId } = await setup();
    const inv = await invoice(client.token, bookingId, "VIRTUAL_ACCOUNT");
    txStatus = mt;
    expect((await poll(client.token, inv.body.invoiceRef)).body).toMatchObject({ status: ours, bookingStatus: "AWAITING_PAYMENT" });
  });

  it("when Midtrans is down: no invoice is created, and a pending one just stays pending", async () => {
    const { client, bookingId } = await setup();
    const inv = await invoice(client.token, bookingId, "QRIS");
    down = true;
    expect((await poll(client.token, inv.body.invoiceRef)).body.status).toBe("PENDING");

    const res = await invoice(client.token, bookingId, "EWALLET");
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe("PAYMENT_GATEWAY_UNAVAILABLE");
    expect(await prisma.invoice.count({ where: { bookingId } })).toBe(1);
  });

  it("the demo pay button refuses Midtrans invoices", async () => {
    const { client, bookingId } = await setup();
    const inv = await invoice(client.token, bookingId, "QRIS");
    const res = await http().post(`/api/dev/gateway/${inv.body.invoiceRef}/pay`).send({ outcome: "success" });
    expect(res.body.error.code).toBe("USE_MIDTRANS_SIMULATOR");
  });
});
