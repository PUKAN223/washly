import { db, HttpError, isUnique, type Tx } from "./db";
import type { MachineHub } from "./machines";

/** How long the head of the queue has to book once notified. */
const CLAIM_MS = Number(process.env.QUEUE_CLAIM_SECONDS ?? 180) * 1000;
const key = (userId: string, machineId: string) => `${userId}:${machineId}`;

export class QueueService {
  constructor(private hub: MachineHub) {
    let running = false;
    setInterval(async () => {
      if (running) return;
      running = true;
      try { await this.tick(); } catch (e) { console.error("[queue]", e); } finally { running = false; }
    }, 1000);
  }

  private async isFree(machineId: string) {
    const m = await db.machine.findUnique({ where: { id: machineId } });
    const live = this.hub.machines.get(machineId);
    return !!m && !m.activeBookingId && !!live?.connected && live.state === "IDLE";
  }

  /** Expire unclaimed turns, then notify the next in line for every free machine. */
  async tick() {
    await db.queueEntry.updateMany({ where: { status: "NOTIFIED", expiresAt: { lt: new Date() } }, data: { status: "EXPIRED", activeKey: null } });
    const waiting = await db.queueEntry.findMany({ where: { status: "WAITING" }, distinct: ["machineId"], select: { machineId: true } });
    for (const { machineId } of waiting) {
      if (!(await this.isFree(machineId))) continue;
      if (await db.queueEntry.findFirst({ where: { machineId, status: "NOTIFIED" } })) continue;
      const head = await db.queueEntry.findFirst({ where: { machineId, status: "WAITING" }, orderBy: { seq: "asc" } });
      if (head) await db.queueEntry.updateMany({ where: { id: head.id, status: "WAITING" }, data: { status: "NOTIFIED", expiresAt: new Date(Date.now() + CLAIM_MS) } });
    }
  }

  async join(userId: string, machineId: string) {
    const machine = await db.machine.findUnique({ where: { id: machineId } });
    if (!machine) throw new HttpError(404, "unknown machine");
    if (machine.outOfOrder) throw new HttpError(409, "machine out of order");
    const others = await db.queueEntry.count({ where: { machineId, activeKey: { not: null } } });
    if (others === 0 && (await this.isFree(machineId))) throw new HttpError(409, "machine available now");
    try { await db.queueEntry.create({ data: { userId, machineId, activeKey: key(userId, machineId) } }); }
    catch (e) { if (!isUnique(e)) throw e; } // already queued: joining twice is a no-op
    return (await this.mine(userId)).find((q) => q.machineId === machineId);
  }

  async leave(userId: string, machineId: string) {
    await db.queueEntry.updateMany({ where: { activeKey: key(userId, machineId) }, data: { status: "LEFT", activeKey: null } });
    return { ok: true };
  }

  async mine(userId: string) {
    const entries = await db.queueEntry.findMany({ where: { userId, activeKey: { not: null } } });
    return Promise.all(entries.map(async (e) => ({
      machineId: e.machineId, status: e.status, expiresAt: e.expiresAt,
      position: 1 + (await db.queueEntry.count({ where: { machineId: e.machineId, activeKey: { not: null }, seq: { lt: e.seq } } })),
    })));
  }

  /** Called inside the booking transaction: a free machine with a queue belongs to the head of the queue. */
  async claim(tx: Tx, userId: string, machineId: string) {
    const head = await tx.queueEntry.findFirst({ where: { machineId, activeKey: { not: null } }, orderBy: { seq: "asc" } });
    if (!head) return;
    if (head.userId !== userId) throw new HttpError(409, "reserved for queue");
    await tx.queueEntry.update({ where: { id: head.id }, data: { status: "BOOKED", activeKey: null } });
  }
}
