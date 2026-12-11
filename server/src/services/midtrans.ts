// S3 `Layanan Gateway Pembayaran`, real provider: Midtrans Core API (sandbox by default). Used for QRIS, Virtual
// Account (BCA) and E-Wallet (GoPay) when MIDTRANS_SERVER_KEY is set; without it Haven keeps the mock gateway.
// Facts checked against the sandbox on 2026-12-11: POST /v2/charge answers HTTP 200 with status_code "201",
// GET /v2/{order_id}/status reports transaction_status and gross_amount as "136000.00".
import { config } from "../config.js";
import { AppError } from "../lib/errors.js";

type Method = "QRIS" | "VIRTUAL_ACCOUNT" | "EWALLET";
type Fetch = typeof fetch;

let settings = { serverKey: config.midtransServerKey, baseUrl: config.midtransBaseUrl, fetch: globalThis.fetch as Fetch };
/** Tests point the adapter at a fake Midtrans; `null` restores the real settings. */
export function configureMidtrans(next: Partial<typeof settings> | null) {
  settings = next ? { ...settings, ...next } : { serverKey: config.midtransServerKey, baseUrl: config.midtransBaseUrl, fetch: globalThis.fetch };
}

export const midtransEnabled = () => settings.serverKey !== "";
export const handlesMethod = (method: string): method is Method => midtransEnabled() && ["QRIS", "VIRTUAL_ACCOUNT", "EWALLET"].includes(method);
export const isSandbox = () => settings.baseUrl.includes("sandbox");

const gatewayDown = () => new AppError(502, "PAYMENT_GATEWAY_UNAVAILABLE", "Layanan pembayaran sedang tidak bisa dihubungi. Coba lagi sebentar ya.");

type MidtransBody = {
  status_code?: string;
  transaction_status?: string;
  fraud_status?: string;
  gross_amount?: string;
  qr_string?: string;
  va_numbers?: { bank: string; va_number: string }[];
  actions?: { name: string; url: string }[];
};

async function call(path: string, body?: object): Promise<MidtransBody> {
  const res = await settings.fetch(`${settings.baseUrl}${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      authorization: `Basic ${Buffer.from(`${settings.serverKey}:`).toString("base64")}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return (await res.json()) as MidtransBody;
}

const PAYMENT: Record<Method, object> = {
  QRIS: { payment_type: "qris" },
  VIRTUAL_ACCOUNT: { payment_type: "bank_transfer", bank_transfer: { bank: "bca" } },
  EWALLET: { payment_type: "gopay" },
};

/** Creates the charge. `destination` is what the person pays to; `payUrl` is the QR image or the e-wallet link. */
export async function charge(method: Method, orderId: string, amount: number, minutes: number) {
  let r: MidtransBody;
  try {
    r = await call("/v2/charge", {
      ...PAYMENT[method],
      transaction_details: { order_id: orderId, gross_amount: amount },
      custom_expiry: { expiry_duration: minutes, unit: "minute" },
    });
  } catch (e) {
    console.warn("[midtrans] charge failed:", (e as Error).message);
    throw gatewayDown();
  }
  if (!r.status_code?.startsWith("2")) {
    console.warn("[midtrans] charge refused:", JSON.stringify(r));
    throw gatewayDown();
  }
  const action = (name: string) => r.actions?.find((a) => a.name === name)?.url ?? null;
  switch (method) {
    case "QRIS":
      return { destination: r.qr_string ?? "", payUrl: action("generate-qr-code") };
    case "VIRTUAL_ACCOUNT":
      return { destination: r.va_numbers?.[0]?.va_number ?? "", payUrl: null };
    case "EWALLET":
      return { destination: action("deeplink-redirect") ?? "", payUrl: action("deeplink-redirect") };
  }
}

export type MidtransStatus = "PENDING" | "PAID" | "FAILED" | "EXPIRED";

/**
 * BR-12 / S3 `verifikasiStatusPembayaran`: the authoritative status, asked with Haven's own key. PAID only when the
 * settled amount matches the invoice. `null` when Midtrans cannot be reached (the invoice simply stays pending).
 */
export async function verifyStatus(orderId: string, expectedAmount: number): Promise<MidtransStatus | null> {
  let r: MidtransBody;
  try {
    r = await call(`/v2/${encodeURIComponent(orderId)}/status`);
  } catch (e) {
    console.warn("[midtrans] status check failed:", (e as Error).message);
    return null;
  }
  switch (r.transaction_status) {
    case "settlement":
    case "capture": {
      if (r.fraud_status && r.fraud_status !== "accept") return "PENDING";
      return Math.round(Number(r.gross_amount)) === expectedAmount ? "PAID" : "FAILED";
    }
    case "expire":
      return "EXPIRED";
    case "cancel":
    case "deny":
    case "failure":
      return "FAILED";
    case "pending":
      return "PENDING";
    default:
      return null; // unknown order or an unexpected answer: change nothing
  }
}

const SIMULATOR = "https://simulator.sandbox.midtrans.com";

/** Sandbox only: where to "pay" without real money (docs.midtrans.com/docs/testing-payment-on-sandbox). */
export function simulatorFor(method: string, destination: string, payUrl: string | null) {
  if (!isSandbox()) return null;
  if (method === "QRIS" && payUrl) return { openUrl: `${SIMULATOR}/v2/qris/index`, copyText: payUrl };
  if (method === "VIRTUAL_ACCOUNT") return { openUrl: `${SIMULATOR}/bca/va/index`, copyText: destination };
  if (method === "EWALLET" && payUrl) return { openUrl: payUrl, copyText: null };
  return null;
}
