// PromptPay top-up against a fake Stripe (no network, no real key). Needs `bun run db` running
// and the washly_test database created by the acceptance test.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from "bun:test";
import { createHmac } from "node:crypto";

setDefaultTimeout(30_000);
const API = "http://localhost:3102", SECRET = "whsec_fake";
const intents = new Map<string, any>();
let fake: ReturnType<typeof Bun.serve>, api: ReturnType<typeof Bun.spawn>, token = "";

const call = async (path: string, o: { body?: unknown; idem?: string; token?: string } = {}) => {
  const r = await fetch(API + path, { method: o.body ? "POST" : "GET", body: o.body ? JSON.stringify(o.body) : undefined,
    headers: { "content-type": "application/json", authorization: `Bearer ${o.token ?? token}`, ...(o.idem ? { "idempotency-key": o.idem } : {}) } });
  return { status: r.status, data: (await r.json().catch(() => null)) as any };
};
const register = async () => (await call("/api/auth/register", { body: { email: `pay-${crypto.randomUUID()}@test.local`, password: "password123", name: "Pay" } })).data.token as string;
const balance = async () => (await call("/api/wallet")).data.balance as number;

beforeAll(async () => {
  fake = Bun.serve({ port: 0, async fetch(req) {
    const id = new URL(req.url).pathname.split("/")[3];
    if (req.method === "GET") return intents.has(id) ? Response.json(intents.get(id)) : new Response("{}", { status: 404 });
    const form = new URLSearchParams(await req.text());
    const pi = { id: `pi_${intents.size + 1}`, status: "requires_action", amount: Number(form.get("amount")), amount_received: 0, currency: form.get("currency"),
      metadata: { userId: form.get("metadata[userId]") }, next_action: { promptpay_display_qr_code: { image_url_png: "https://qr.example/x.png", hosted_instructions_url: "https://pay.example/x" } } };
    intents.set(pi.id, pi);
    return Response.json(pi);
  } });
  api = Bun.spawn([process.execPath, "src/index.ts"], { cwd: new URL("..", import.meta.url).pathname.replace(/^\/(\w:)/, "$1"), stdout: "ignore", stderr: "ignore",
    env: { ...process.env, DATABASE_URL: "postgresql://washly:washly@localhost:5432/washly_test", MQTT_URL: "mqtt://localhost:1884", PORT: "3102", JWT_SECRET: "test-secret",
      STRIPE_SECRET_KEY: "sk_test_fake", STRIPE_WEBHOOK_SECRET: SECRET, STRIPE_API_BASE: `http://localhost:${fake.port}` } });
  for (let i = 0; i < 80; i++) { if (await fetch(API + "/api/programs").then((r) => r.ok).catch(() => false)) break; await Bun.sleep(250); }
  token = await register();
});
afterAll(() => { api?.kill(); fake?.stop(true); });

const paid = (id: string) => Object.assign(intents.get(id), { status: "succeeded", amount_received: intents.get(id).amount, next_action: null });

test("QR is shown, credit arrives only after payment, and only once", async () => {
  expect((await call("/api/payments/config")).data.promptpay).toBe(true);
  const made = await call("/api/payments/promptpay", { body: { amount: 100 }, idem: "pay-test-0001" });
  expect(made.data.qr).toContain("https://");
  expect((await call(`/api/payments/${made.data.id}`)).data.status).toBe("requires_action");
  expect(await balance()).toBe(0);
  paid(made.data.id);
  for (let i = 0; i < 3; i++) expect((await call(`/api/payments/${made.data.id}`)).data.status).toBe("succeeded");
  expect(await balance()).toBe(100);

  const body = JSON.stringify({ type: "payment_intent.succeeded", data: { object: intents.get(made.data.id) } });
  const t = Math.floor(Date.now() / 1000), sig = createHmac("sha256", SECRET).update(`${t}.${body}`).digest("hex");
  const hook = (v1: string) => fetch(API + "/api/payments/webhook", { method: "POST", body, headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=${v1}` } });
  expect((await hook(sig)).status).toBe(200);
  expect((await hook("0".repeat(64))).status).toBe(400);
  expect(await balance()).toBe(100);
});

test("another member cannot see the payment; free mock credit and tiny amounts are refused", async () => {
  const made = await call("/api/payments/promptpay", { body: { amount: 50 }, idem: "pay-test-0002" });
  expect((await call(`/api/payments/${made.data.id}`, { token: await register() })).status).toBe(404);
  expect((await call("/api/wallet/topup/mock", { body: { amount: 50 }, idem: "pay-test-mock" })).status).toBe(403);
  expect((await call("/api/payments/promptpay", { body: { amount: 5 }, idem: "pay-test-0003" })).status).toBe(400);
});
