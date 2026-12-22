import { Elysia, t } from "elysia";
import { cors } from "@elysiajs/cors";
import { MachineHub } from "./machines";
import { auth, requireUser, requireAdmin } from "./auth";
import { db, HttpError } from "./db";
import { topup } from "./wallet";
import { BookingService, cancelUntil } from "./booking";
import { QueueService } from "./queue";
import { line, stats } from "./member";
import { checkPayment, createPromptPay, stripeEnabled, webhook } from "./payments";
import { randomBytes, timingSafeEqual } from "node:crypto";

const machines = await db.machine.findMany();
const hub = new MachineHub(process.env.MQTT_URL ?? "mqtt://localhost:1883", machines.map((m) => m.id));
const queue = new QueueService(hub);
const bookings = new BookingService(hub, queue);
await bookings.recover();

// Simulator pairing: every machine gets a random read-only token; the iPad display must present it.
const newToken = () => randomBytes(18).toString("base64url");
for (const m of machines) if (!m.simulatorToken) await db.machine.update({ where: { id: m.id }, data: { simulatorToken: newToken() } });
const tokenOk = async (id: string, given: string | undefined) => {
  const m = await db.machine.findUnique({ where: { id }, select: { simulatorToken: true } });
  if (!m?.simulatorToken || !given) return false;
  const a = Buffer.from(m.simulatorToken), b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
};
const WEB_URL = process.env.WEB_URL ?? "http://localhost:3000";

const sse = (id: string) => {
  let off: () => void;
  return new Response(new ReadableStream({
    start(c) {
      const enc = new TextEncoder();
      const push = (s: unknown) => c.enqueue(enc.encode(`data: ${JSON.stringify(s)}\n\n`));
      push(hub.machines.get(id));
      const l = (s: any) => s.machine_id === id && push(s);
      hub.listeners.add(l);
      const ka = setInterval(() => c.enqueue(enc.encode(": ka\n\n")), 15000);
      off = () => { hub.listeners.delete(l); clearInterval(ka); };
    },
    cancel() { off?.(); },
  }), { headers: { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" } });
};

// Public view of a machine. NEVER return the whole row: it holds the simulator pairing token.
const publicMachine = async (m: { id: string; name: string; capacityKg: number; activeBookingId: string | null; outOfOrder: boolean }) => ({
  outOfOrder: m.outOfOrder,
  id: m.id, name: m.name, capacityKg: m.capacityKg, busy: !!m.activeBookingId,
  queueLength: await db.queueEntry.count({ where: { machineId: m.id, activeKey: { not: null } } }),
  live: hub.machines.get(m.id) && { ...hub.machines.get(m.id)!, booking_id: undefined },
});

const idem = (headers: Record<string, string | undefined>) => {
  const k = headers["idempotency-key"];
  if (!k || k.length < 8 || k.length > 100) throw new HttpError(400, "Idempotency-Key header required (8-100 chars)");
  return k;
};

// admin-only direct device control (users go through /api/bookings)
const adminCmd = (action: string) => async ({ params }: { params: { id: string } }) => {
  const ack = await hub.send(params.id, { action }).catch((e) => { throw new HttpError(e.message === "unknown machine" ? 404 : 503, e.message); });
  if (!ack.success) throw new HttpError(409, ack.error ?? "rejected");
  return ack;
};

new Elysia()
  .use(cors())
  .onError(({ error, set, code }) => {
    if (error instanceof HttpError) { set.status = error.status; return { error: error.message }; }
    if (code === "VALIDATION") { set.status = 400; return { error: "invalid input" }; }
    if (code === "NOT_FOUND") { set.status = 404; return { error: "not found" }; }
    console.error(error); set.status = 500; return { error: "internal error" };
  })
  .use(auth)
  // ---- public reads
  .get("/api/programs", () => db.program.findMany({ where: { active: true }, orderBy: { price: "asc" } }))
  .get("/api/machines", async () => Promise.all((await db.machine.findMany({ orderBy: { id: "asc" } })).map(publicMachine)))
  .get("/api/machines/:id", async ({ params }) => {
    const m = await db.machine.findUnique({ where: { id: params.id } });
    if (!m) throw new HttpError(404, "not found");
    return publicMachine(m);
  })
  .get("/api/machines/:id/status", ({ params }) => hub.machines.get(params.id) ?? new Response(JSON.stringify({ error: "not found" }), { status: 404 }))
  .get("/api/machines/:id/events", ({ params }) => sse(params.id))
  .get("/api/simulator/:id", async ({ params, query }) => {
    if (!(await tokenOk(params.id, query.token))) throw new HttpError(401, "invalid pairing token");
    return sse(params.id);
  })
  .get("/api/simulator/:id/line", async ({ params, query }) => {
    if (!(await tokenOk(params.id, query.token))) throw new HttpError(401, "invalid pairing token");
    return line(hub, params.id);
  })
  // Stripe calls this; authenticity comes from the signature, so it needs the raw body.
  .post("/api/payments/webhook", ({ body, headers }) => webhook(body as string, headers["stripe-signature"]), { parse: ({ request }) => request.text() })
  // ---- wallet
  .guard({ beforeHandle: requireUser }, (app) => app
    .get("/api/wallet", async ({ user }) => {
      const w = await db.wallet.findUniqueOrThrow({ where: { userId: user!.id } });
      return { balance: w.balance, held: w.held, available: w.balance - w.held };
    })
    .get("/api/wallet/transactions", ({ user }) => db.walletTx.findMany({ where: { userId: user!.id }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, type: true, amount: true, bookingId: true, createdAt: true } }))
    .get("/api/payments/config", () => ({ promptpay: stripeEnabled }))
    .post("/api/payments/promptpay", ({ user, body, headers }) => createPromptPay(user!.id, body.amount, idem(headers)),
      { body: t.Object({ amount: t.Integer({ minimum: 10, maximum: 10000 }) }) })
    .get("/api/payments/:id", ({ user, params }) => checkPayment(user!.id, params.id))
    .post("/api/wallet/topup/mock", async ({ user, body, headers }) => {
      if (stripeEnabled) throw new HttpError(403, "mock top-up disabled"); // no free credit once payments are on
      const r = await topup(user!.id, body.amount, idem(headers));
      const w = await db.wallet.findUniqueOrThrow({ where: { userId: user!.id } });
      return { applied: r.applied, balance: w.balance, available: w.balance - w.held };
    }, { body: t.Object({ amount: t.Integer({ minimum: 1, maximum: 10000 }) }) })
    // ---- bookings
    .post("/api/bookings", async ({ user, body, headers, set }) => {
      const { booking, replay } = await bookings.create(user!.id, body.machine_id, body.program, idem(headers));
      set.status = replay ? 200 : 201;
      return booking;
    }, { body: t.Object({ machine_id: t.String(), program: t.String() }) })
    .get("/api/bookings", ({ user }) => db.booking.findMany({ where: { userId: user!.id }, orderBy: { createdAt: "desc" }, take: 100 }))
    .get("/api/bookings/:id", async ({ user, params }) => {
      const b = await db.booking.findUnique({ where: { id: params.id } });
      if (!b || (b.userId !== user!.id && user!.role !== "ADMIN")) throw new HttpError(404, "not found");
      return { ...b, cancelUntil: cancelUntil(b) };
    })
    .post("/api/bookings/:id/cancel", ({ user, params }) => bookings.cancel(user!.id, params.id))
    .get("/api/queue", ({ user }) => queue.mine(user!.id))
    .get("/api/me/stats", ({ user }) => stats(user!.id))
    .get("/api/machines/:id/line", ({ user, params }) => line(hub, params.id, user!.id))
    .post("/api/machines/:id/queue", ({ user, params }) => queue.join(user!.id, params.id))
    .delete("/api/machines/:id/queue", ({ user, params }) => queue.leave(user!.id, params.id))
    .post("/api/bookings/:id/collect", ({ user, params }) => bookings.collect(user!.id, params.id)))
  // ---- admin device control
  .guard({ beforeHandle: requireAdmin }, (app) => app
    .get("/api/machines/:id/simulator-link", async ({ params }) => {
      const m = await db.machine.findUnique({ where: { id: params.id } });
      if (!m) throw new HttpError(404, "not found");
      return { url: `${WEB_URL}/simulator/${m.id}?token=${m.simulatorToken}` };
    })
    .post("/api/machines/:id/simulator-link/rotate", async ({ params }) => {   // invalidates the old link
      const m = await db.machine.update({ where: { id: params.id }, data: { simulatorToken: newToken() } }).catch(() => { throw new HttpError(404, "not found"); });
      return { url: `${WEB_URL}/simulator/${m.id}?token=${m.simulatorToken}` };
    })
    .post("/api/machines/:id/service", async ({ params, body }) => {   // mark broken / back in service
      await db.machine.update({ where: { id: params.id }, data: { outOfOrder: body.outOfOrder } }).catch(() => { throw new HttpError(404, "not found"); });
      return { ok: true };
    }, { body: t.Object({ outOfOrder: t.Boolean() }) })
    .post("/api/machines/:id/stop", adminCmd("STOP"))
    .post("/api/machines/:id/reset", adminCmd("RESET")))
  .listen(Number(process.env.PORT ?? 3001));
console.log("[api] http://localhost:" + (process.env.PORT ?? 3001));
