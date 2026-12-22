// End-to-end acceptance tests (PROJECT.md §15). Needs `bun run db` running; uses its own database
// (washly_test), broker port and API port, and a software device instead of the ESP8266.
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from "bun:test";
import { PrismaClient } from "@prisma/client";
import mqtt from "mqtt";

setDefaultTimeout(40_000);
const ROOT = new URL("../../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
const DB_URL = "postgresql://washly:washly@localhost:5432/washly_test";
const MQTT_PORT = "1884", API = "http://localhost:3101", BROKER = `mqtt://localhost:${MQTT_PORT}`;
const env = { ...process.env, DATABASE_URL: DB_URL, MQTT_URL: BROKER, MQTT_PORT, PORT: "3101", JWT_SECRET: "test-secret",
  STRIPE_SECRET_KEY: "", DEMO_SCALE: "0.005", CANCEL_GRACE_SECONDS: "4", QUEUE_CLAIM_SECONDS: "5" };

const procs: ReturnType<typeof Bun.spawn>[] = [];
const run = (script: string, cwd = ROOT) => { const p = Bun.spawn([process.execPath, script], { cwd, env, stdout: "ignore", stderr: "inherit" }); procs.push(p); return p; };
const sleep = (ms: number) => Bun.sleep(ms);
async function until<T>(fn: () => Promise<T>, what: string, ms = 20_000): Promise<NonNullable<T>> {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = await fn().catch(() => null); if (v) return v as NonNullable<T>; await sleep(200); }
  throw new Error("timeout waiting for " + what);
}
let db: PrismaClient, broker: ReturnType<typeof run>, obs: mqtt.MqttClient, mute: mqtt.MqttClient, hb: ReturnType<typeof setInterval>;
let user = "", other = "", admin = "";

async function call(path: string, o: { token?: string; method?: string; body?: unknown; idem?: string } = {}) {
  const r = await fetch(API + path, {
    method: o.method ?? (o.body ? "POST" : "GET"),
    headers: { ...(o.body ? { "content-type": "application/json" } : {}), ...(o.token ? { authorization: `Bearer ${o.token}` } : {}), ...(o.idem ? { "idempotency-key": o.idem } : {}) },
    body: o.body ? JSON.stringify(o.body) : undefined,
  });
  return { status: r.status, data: (await r.json().catch(() => null)) as any };
}
const book = (token: string, idem: string, program = "quick", machine_id = "WM-001") => call("/api/bookings", { token, idem, body: { machine_id, program } });
const machine = async (id = "WM-001") => (await call(`/api/machines/${id}`)).data;
const wallet = async (token = user) => (await call("/api/wallet", { token })).data;
const booking = async (id: string, token = user) => (await call(`/api/bookings/${id}`, { token })).data;
const idle = () => until(async () => { const m = await machine(); return m.live.state === "IDLE" && !m.busy; }, "WM-001 idle");
const freeUp = async () => { // bring WM-001 back to IDLE whatever it is doing
  await call("/api/machines/WM-001/stop", { token: admin, method: "POST" });
  await call("/api/machines/WM-001/reset", { token: admin, method: "POST" });
  await idle();
};
/** Read the first SSE events of a stream until `pred` matches. */
async function sse(url: string, pred: (d: any) => boolean, ms = 15_000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal }); const rd = r.body!.getReader(); let buf = "";
    for (;;) {
      const { value, done } = await rd.read(); if (done) throw new Error("stream ended");
      buf += new TextDecoder().decode(value);
      for (const line of buf.split("\n")) if (line.startsWith("data: ")) { try { const d = JSON.parse(line.slice(6)); if (pred(d)) return d; } catch { /* partial */ } }
      buf = buf.slice(buf.lastIndexOf("\n") + 1);
    }
  } finally { clearTimeout(t); ac.abort(); }
}

beforeAll(async () => {
  const push = Bun.spawnSync([process.execPath, "x", "prisma", "db", "push", "--skip-generate"], { cwd: ROOT + "apps/api", env });
  if (push.exitCode !== 0) throw new Error("db push failed (is `bun run db` running?)\n" + push.stderr.toString());
  if (!DB_URL.endsWith("/washly_test")) throw new Error("refusing to clean a non-test database");
  db = new PrismaClient({ datasourceUrl: DB_URL });
  await db.$transaction([db.command.deleteMany(), db.walletTx.deleteMany(), db.booking.deleteMany(), db.queueEntry.deleteMany(), db.wallet.deleteMany(), db.user.deleteMany(), db.machine.updateMany({ data: { activeBookingId: null } })]);
  Bun.spawnSync([process.execPath, "prisma/seed.ts"], { cwd: ROOT + "apps/api", env });
  await db.machine.upsert({ where: { id: "WM-002" }, update: { outOfOrder: false, name: "mute test machine" }, create: { id: "WM-002", name: "mute test machine" } });

  broker = run("infra/dev-broker/index.ts"); await sleep(1500);
  run("src/index.ts", ROOT + "apps/api");
  run("apps/api/scripts/fake-device.ts");
  obs = mqtt.connect(BROKER);
  // WM-002: online and IDLE, but never acknowledges a command
  mute = mqtt.connect(BROKER);
  const beat = () => {
    mute.publish("washly/devices/WM-002/status", JSON.stringify({ machine_id: "WM-002", state: "IDLE", program: null, duration: 0, remaining_time: 0, progress: 0, booking_id: null, connected: true }), { retain: true });
    mute.publish("washly/devices/WM-002/heartbeat", JSON.stringify({ machine_id: "WM-002" }));
  };
  mute.on("connect", beat); hb = setInterval(beat, 3000);
  await until(async () => (await machine()).live.connected && (await machine("WM-002")).live.connected, "devices online");
  const login = async (email: string, password: string) => (await call("/api/auth/login", { body: { email, password } })).data.token as string;
  user = await login("user@washly.local", "user1234");
  admin = await login("admin@washly.local", "admin1234");
  other = (await call("/api/auth/register", { body: { email: "other@washly.local", password: "other1234", name: "Other" } })).data.token;
}, 90_000);

afterAll(async () => { clearInterval(hb); obs?.end(true); mute?.end(true); for (const p of procs) p.kill(); await db?.$disconnect(); });

test("1-3: login, view wallet, mock top-up (idempotent)", async () => {
  expect(user.length).toBeGreaterThan(20);
  expect((await wallet()).balance).toBe(0);
  for (const i of [0, 1]) await call("/api/wallet/topup/mock", { token: user, idem: "topup-test-0001", body: { amount: 1000 } });
  await call("/api/wallet/topup/mock", { token: other, idem: "topup-test-0002", body: { amount: 200 } });
  expect((await wallet()).balance).toBe(1000);
});

test("4-5: select machine and program; public data leaks no pairing token", async () => {
  const list = await call("/api/machines");
  expect(list.data.map((m: any) => m.id)).toContain("WM-001");
  expect(JSON.stringify(list.data) + JSON.stringify(await machine())).not.toContain("simulatorToken");
  expect((await call("/api/programs")).data.length).toBe(4);
});

test("6-12: booking reaches the device; simulator and member app see live progress", async () => {
  const link = (await call("/api/machines/WM-001/simulator-link", { token: admin })).data.url as string;
  const simToken = new URL(link).searchParams.get("token");
  const r = await book(user, "book-flow-0001");
  expect(r.status).toBe(201);
  expect(r.data.status).toBe("RUNNING");
  const sim = await sse(`${API}/api/simulator/WM-001?token=${simToken}`, (d) => d.state === "WASHING");
  expect(sim.program).toBe("quick");
  const later = await sse(`${API}/api/machines/WM-001/events`, (d) => d.state === "WASHING" && d.progress > 0);
  expect(later.remaining_time).toBeLessThan(later.duration);
  await until(async () => (await booking(r.data.id)).status === "COMPLETED", "completion");
  expect((await wallet()).balance).toBe(970);
  expect((await call(`/api/bookings/${r.data.id}/collect`, { token: user, method: "POST" })).status).toBe(200);
  await idle();
});

test("14: a duplicate command_id is acknowledged but not executed again", async () => {
  const cmd = { command_id: "CMD-dup-test", machine_id: "WM-001", action: "START", booking_id: "BK-x", program: "quick", duration: 30 };
  const acks: any[] = [];
  obs.subscribe("washly/devices/WM-001/ack"); obs.on("message", (t, p) => { const a = JSON.parse(p.toString()); if (a.command_id === cmd.command_id) acks.push(a); });
  await sleep(300);
  obs.publish("washly/devices/WM-001/command", JSON.stringify(cmd), { qos: 1 });
  await until(async () => acks.length === 1, "first ack"); await sleep(2000);
  const before = (await machine()).live.remaining_time;
  obs.publish("washly/devices/WM-001/command", JSON.stringify(cmd), { qos: 1 });
  await until(async () => acks.length === 2, "second ack");
  expect(acks[1]).toEqual(acks[0]);
  await sleep(1200);
  expect((await machine()).live.remaining_time).toBeLessThan(before); // timer was not restarted
  await freeUp();
});

test("15: parallel duplicate requests create one booking and one charge", async () => {
  const start = (await wallet()).balance;
  const rs = await Promise.all(Array.from({ length: 6 }, () => book(user, "book-para-0001")));
  expect(rs.map((r) => r.status).filter((s) => s >= 300)).toEqual([]);
  expect(new Set(rs.map((r) => r.data.id)).size).toBe(1);
  await sleep(500);
  expect((await wallet()).balance).toBe(start - 30);
  await freeUp();
});

test("cancel: refunded once inside the window, refused after it, owner only", async () => {
  const start = (await wallet()).balance;
  const a = (await book(user, "book-cancel-001", "heavy")).data;
  expect((await call(`/api/bookings/${a.id}/cancel`, { token: other, method: "POST" })).status).toBe(404);
  for (const i of [0, 1]) expect((await call(`/api/bookings/${a.id}/cancel`, { token: user, method: "POST" })).data.status).toBe("CANCELLED");
  await sleep(1000);
  expect((await wallet()).balance).toBe(start);
  await idle();
  const b = (await book(user, "book-cancel-002", "heavy")).data;
  await sleep(4500);
  expect((await call(`/api/bookings/${b.id}/cancel`, { token: user, method: "POST" })).status).toBe(409);
  await freeUp();
});

test("a wash running for a cancelled booking is stopped", async () => {
  const cancelled = await db.booking.findFirstOrThrow({ where: { status: "CANCELLED" } });
  obs.publish("washly/devices/WM-001/command", JSON.stringify({ command_id: "CMD-ghost", machine_id: "WM-001", action: "START", booking_id: cancelled.id, program: "quick", duration: 60 }), { qos: 1 });
  await sleep(2500);
  expect((await machine()).live.state).toBe("IDLE");
});

test("queue: position, notification, priority for the head, expiry passes the turn on", async () => {
  expect((await call("/api/machines/WM-001/queue", { token: other, method: "POST" })).status).toBe(409); // free => just book
  const run1 = (await book(user, "book-queue-001")).data;
  const joined = await call("/api/machines/WM-001/queue", { token: other, method: "POST" });
  expect(joined.data).toMatchObject({ position: 1, status: "WAITING" });
  await call("/api/machines/WM-001/queue", { token: other, method: "POST" });
  expect((await machine()).queueLength).toBe(1); // joining twice is a no-op
  await until(async () => (await booking(run1.id)).status === "COMPLETED", "completion");
  await call(`/api/bookings/${run1.id}/collect`, { token: user, method: "POST" });
  await until(async () => (await call("/api/queue", { token: other })).data[0]?.status === "NOTIFIED", "notified");
  expect((await book(user, "book-queue-002")).status).toBe(409); // not my turn
  const mine = await book(other, "book-queue-003");
  expect(mine.status).toBe(201);
  expect((await call("/api/queue", { token: other })).data).toEqual([]);
  // expiry: user queues, never books
  await call("/api/machines/WM-001/queue", { token: user, method: "POST" });
  await freeUp();
  await until(async () => (await call("/api/queue", { token: user })).data[0]?.status === "NOTIFIED", "notified");
  await until(async () => (await call("/api/queue", { token: user })).data.length === 0, "expiry");
  expect((await book(other, "book-queue-004")).status).toBe(201);
  await freeUp();
});

test("no ack: credits are released and the machine is freed", async () => {
  const start = (await wallet()).balance;
  const r = await book(user, "book-mute-0001", "quick", "WM-002");
  expect(r.status).toBe(503);
  expect(await wallet()).toMatchObject({ balance: start, held: 0 });
  expect((await machine("WM-002")).busy).toBe(false);
});

test("13: device and backend reconnect after a network outage", async () => {
  broker.kill(); await sleep(2000);
  broker = run("infra/dev-broker/index.ts");
  await sleep(6000);
  const r = await until(async () => { const x = await book(user, "book-reconn-001"); return x.status === 201 && x; }, "booking after reconnect");
  expect(r.data.status).toBe("RUNNING");
  await freeUp();
});

test("offline device: booking refused, nothing charged", async () => {
  clearInterval(hb);
  await mute.publishAsync("washly/devices/WM-002/presence", "offline", { retain: true, qos: 1 });
  await until(async () => !(await machine("WM-002")).live.connected, "offline");
  const start = (await wallet()).balance;
  expect((await book(user, "book-off-00001", "quick", "WM-002")).status).toBe(503);
  expect((await wallet()).balance).toBe(start);
});

test("profile: name is free to change, email and password need the current one", async () => {
  const reg = await call("/api/auth/register", { body: { email: "p@test.local", password: "password123", name: "Somchai" } });
  const token = reg.data.token, patch = (body: unknown) => call("/api/auth/me", { token, method: "PATCH", body });
  expect((await patch({ name: "สมชาย" })).data.name).toBe("สมชาย");
  expect((await patch({ email: "p2@test.local" })).status).toBe(403);
  expect((await patch({ password: "newpassword1", currentPassword: "nope" })).status).toBe(403);
  expect((await patch({ password: "newpassword1", currentPassword: "password123" })).status).toBe(200);
  expect((await call("/api/auth/login", { body: { email: "p@test.local", password: "newpassword1" } })).status).toBe(200);
});

test("XP counts finished washes only and the line masks other members", async () => {
  await freeUp();
  const before = (await call("/api/me/stats", { token: user })).data;
  const b = await book(user, "line-test-1");
  expect(b.status).toBe(201);
  await call("/api/machines/WM-001/queue", { token: other, method: "POST" });
  const seen = (await call("/api/machines/WM-001/line", { token: other })).data;
  expect(seen.current.isMe).toBe(false);
  expect(seen.current.name).toEndWith("•••");
  expect(seen.current.endsAt).toBeTruthy();
  expect(seen.queue).toMatchObject([{ position: 1, isMe: true }]);
  await until(async () => (await booking(b.data.id)).status === "COMPLETED", "wash done");
  const after = (await call("/api/me/stats", { token: user })).data;
  expect(after.washes).toBe(before.washes + 1);
  expect(after.xp).toBe(before.xp + b.data.price);
  await call("/api/machines/WM-001/queue", { token: other, method: "DELETE" });
  await freeUp();
});

test("an out-of-order machine refuses bookings and queueing", async () => {
  const service = (outOfOrder: boolean, token = admin) => call("/api/machines/WM-001/service", { token, body: { outOfOrder } });
  expect((await service(true, user)).status).toBe(403);
  expect((await service(true)).status).toBe(200);
  expect((await machine()).outOfOrder).toBe(true);
  expect((await book(user, "broken-test-1")).data.error).toBe("machine out of order");
  expect((await call("/api/machines/WM-001/queue", { token: user, method: "POST" })).status).toBe(409);
  await service(false);
});

test("profile photo accepts only a small inline image", async () => {
  const patch = (avatar: unknown) => call("/api/auth/me", { token: user, method: "PATCH", body: { avatar } });
  expect((await patch("data:image/jpeg;base64,/9j/4AAQ")).data.avatar).toStartWith("data:image/jpeg");
  expect((await patch("https://example.com/me.png")).status).toBe(400);
  expect((await patch("data:image/svg+xml;base64,PHN2Zz4=")).status).toBe(400);
  expect((await patch(null)).data.avatar).toBeNull();
});
