// Stripe PromptPay top-up, TEST MODE ONLY. 1 THB = 1 credit.
// Stripe is the source of truth: credit is added only after Stripe says the PaymentIntent succeeded,
// and the ledger key `stripe:<intent id>` makes sure it is added once (polling and webhook may both arrive).
import { createHmac, timingSafeEqual } from "node:crypto";
import { db, HttpError } from "./db";
import { topup } from "./wallet";

const KEY = process.env.STRIPE_SECRET_KEY ?? "";
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "";
const BASE = (process.env.NODE_ENV !== "production" && process.env.STRIPE_API_BASE) || "https://api.stripe.com";

export const stripeEnabled = /^(sk|rk)_test_/.test(KEY);
if (KEY && !stripeEnabled) console.error("[stripe] ignored: only a test key (sk_test_…) is accepted");

type Intent = {
  id: string; status: string; amount: number; amount_received: number; currency: string;
  metadata: { userId?: string };
  next_action?: { promptpay_display_qr_code?: { image_url_png: string; hosted_instructions_url: string } } | null;
};

async function stripe(path: string, form?: Record<string, string>, idem?: string): Promise<Intent> {
  if (!stripeEnabled) throw new HttpError(503, "payments not configured");
  const r = await fetch(`${BASE}/v1/${path}`, {
    method: form ? "POST" : "GET",
    headers: { authorization: `Bearer ${KEY}`, ...(idem ? { "idempotency-key": idem } : {}) },
    body: form ? new URLSearchParams(form) : undefined,
    signal: AbortSignal.timeout(15_000),
  }).catch(() => { throw new HttpError(502, "payment provider unreachable"); });
  const data: any = await r.json().catch(() => ({}));
  if (!r.ok) { console.error("[stripe]", r.status, data?.error?.message); throw new HttpError(502, "payment provider error"); }
  return data as Intent;
}

/** Adds the credit for a paid intent. Safe to call any number of times. */
async function settle(pi: Intent) {
  if (pi.status !== "succeeded" || pi.currency !== "thb" || !pi.metadata?.userId) return;
  const credits = Math.floor(pi.amount_received / 100);
  if (credits > 0 && (await db.wallet.findUnique({ where: { userId: pi.metadata.userId } }))) await topup(pi.metadata.userId, credits, `stripe:${pi.id}`);
}

const view = (pi: Intent) => ({
  id: pi.id, amount: pi.amount / 100, status: pi.status,
  qr: pi.next_action?.promptpay_display_qr_code?.image_url_png ?? null,
  instructionsUrl: pi.next_action?.promptpay_display_qr_code?.hosted_instructions_url ?? null,
});

export async function createPromptPay(userId: string, amount: number, idem: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
  return view(await stripe("payment_intents", {
    amount: String(amount * 100), currency: "thb", confirm: "true",
    "payment_method_types[]": "promptpay",
    "payment_method_data[type]": "promptpay",
    "payment_method_data[billing_details][email]": user.email,
    "metadata[userId]": userId,
  }, `washly:${userId}:${idem}`));
}

export async function checkPayment(userId: string, id: string) {
  if (!/^pi_\w+$/.test(id)) throw new HttpError(404, "not found");
  const pi = await stripe(`payment_intents/${id}`);
  if (pi.metadata?.userId !== userId) throw new HttpError(404, "not found");
  await settle(pi);
  return view(pi);
}

/** Stripe-Signature: t=<unix>,v1=<hmac of "t.body">. */
export async function webhook(raw: string, header = "") {
  const parts = header.split(",").map((p) => p.split("=") as [string, string]);
  const t = parts.find((p) => p[0] === "t")?.[1] ?? "";
  const want = createHmac("sha256", WEBHOOK_SECRET).update(`${t}.${raw}`).digest();
  const ok = !!WEBHOOK_SECRET && Math.abs(Date.now() / 1000 - Number(t)) < 300 &&
    parts.some(([k, v]) => k === "v1" && v?.length === 64 && timingSafeEqual(Buffer.from(v, "hex"), want));
  if (!ok) throw new HttpError(400, "bad signature");
  const event = JSON.parse(raw);
  if (event.type === "payment_intent.succeeded") await settle(event.data.object);
  return { received: true };
}
