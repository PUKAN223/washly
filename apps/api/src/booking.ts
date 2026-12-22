import { randomUUID } from "node:crypto";
import { db, HttpError, isUnique } from "./db";
import { hold, releaseTx, captureTx, refundTx } from "./wallet";
import type { MachineHub, MachineStatus } from "./machines";
import type { QueueService } from "./queue";

// DEMO_SCALE shrinks real durations for demos (0.01 => 40 min becomes ~24 s).
const SCALE = Number(process.env.DEMO_SCALE ?? 1);
// Cancellation policy: full refund if cancelled within this window after the wash starts; not allowed after.
const GRACE_MS = Number(process.env.CANCEL_GRACE_SECONDS ?? 60) * 1000;
export const cancelUntil = (b: { status: string; startedAt: Date | null }) =>
  b.status === "RUNNING" && b.startedAt ? new Date(b.startedAt.getTime() + GRACE_MS) : null;

export class BookingService {
  constructor(private hub: MachineHub, private queue: QueueService) {
    hub.listeners.add((s) => this.onStatus(s).catch((e) => console.error("[booking] onStatus", e)));
  }

  /** Crash recovery: bookings left PENDING can never be confirmed — release their holds. */
  async recover() {
    for (const b of await db.booking.findMany({ where: { status: "PENDING" } })) await this.fail(b.id, "interrupted");
  }

  private replayOf(userId: string, idemKey: string) {
    return db.booking.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey: idemKey } } });
  }

  /** Validate, then atomically lock the machine, create the booking and hold the credits. */
  private async open(userId: string, machineId: string, programKey: string, idemKey: string) {
    const [program, machine] = await Promise.all([db.program.findUnique({ where: { key: programKey } }), db.machine.findUnique({ where: { id: machineId } })]);
    if (!program?.active) throw new HttpError(400, "unknown program");
    if (!machine) throw new HttpError(404, "unknown machine");
    if (machine.outOfOrder) throw new HttpError(409, "machine out of order");
    const live = this.hub.machines.get(machineId);
    if (!live?.connected) throw new HttpError(503, "machine offline");
    if (live.state !== "IDLE") throw new HttpError(409, "machine busy");

    const id = randomUUID();
    const duration = Math.max(5, Math.round(program.duration * SCALE));
    const booking = await db.$transaction(async (tx) => {
      // atomic machine lock: only one booking can own the machine
      const locked = await tx.$executeRaw`UPDATE "Machine" SET "activeBookingId" = ${id} WHERE id = ${machineId} AND "activeBookingId" IS NULL`;
      if (locked === 0) throw new HttpError(409, "machine busy");
      await this.queue.claim(tx, userId, machineId);
      const b = await tx.booking.create({ data: { id, userId, machineId, programKey, price: program.price, duration, commandId: `CMD-${randomUUID()}`, idempotencyKey: idemKey } });
      await hold(tx, userId, program.price, id);
      return b;
    });
    return { booking, program, duration };
  }

  async create(userId: string, machineId: string, programKey: string, idemKey: string) {
    const existing = await this.replayOf(userId, idemKey);
    if (existing) return { booking: existing, replay: true };

    let opened;
    try { opened = await this.open(userId, machineId, programKey, idemKey); }
    catch (e) {
      // a concurrent request with the same idempotency key may have won the race: replay its booking
      const dup = await this.replayOf(userId, idemKey);
      if (dup) return { booking: dup, replay: true };
      throw e;
    }
    const { booking, program, duration } = opened;
    const id = booking.id;

    await db.command.create({ data: { id: booking.commandId, bookingId: id, machineId, action: "START" } });
    try {
      const ack = await this.hub.send(machineId, { action: "START", booking_id: id, program: programKey, duration }, booking.commandId);
      if (!ack.success) {
        await db.command.update({ where: { id: booking.commandId }, data: { status: "REJECTED", error: ack.error ?? null } });
        await this.fail(id, ack.error ?? "rejected");
        throw new HttpError(409, `machine rejected start: ${ack.error}`);
      }
      await db.command.update({ where: { id: booking.commandId }, data: { status: "ACKED" } });
      const done = await db.$transaction(async (tx) => {
        await captureTx(tx, userId, program.price, id);
        return tx.booking.update({ where: { id }, data: { status: "RUNNING", startedAt: new Date() } });
      });
      return { booking: done, replay: false };
    } catch (e: any) {
      if (e instanceof HttpError) throw e;
      const timedOut = e.message === "ack timeout";
      await db.command.update({ where: { id: booking.commandId }, data: { status: "TIMEOUT", error: e.message } }).catch(() => {});
      // The START may still have reached the device: queue a STOP behind it (MQTT keeps order) so it can't run unpaid.
      if (timedOut) this.hub.client.publish(`washly/devices/${machineId}/command`, JSON.stringify({ command_id: `CMD-${randomUUID()}`, machine_id: machineId, action: "STOP" }), { qos: 1 });
      await this.fail(id, e.message);
      throw new HttpError(503, `machine did not confirm start (${e.message})`);
    }
  }

  /** Release the held credits, mark FAILED, free the machine. Safe to call more than once. */
  async fail(bookingId: string, reason: string) {
    await db.$transaction(async (tx) => {
      const b = await tx.booking.findUnique({ where: { id: bookingId } });
      if (!b || b.status !== "PENDING") return;
      await releaseTx(tx, b.userId, b.price, b.id);
      await tx.booking.update({ where: { id: b.id }, data: { status: "FAILED", endedAt: new Date() } });
      await tx.machine.updateMany({ where: { id: b.machineId, activeBookingId: b.id }, data: { activeBookingId: null } });
    }).catch((e) => { if (!isUnique(e)) throw e; });
    console.log(`[booking] ${bookingId} failed: ${reason}`);
  }

  /** Reconcile DB with the ESP's authoritative state. */
  private async onStatus(s: MachineStatus) {
    // A wash running for a booking we already gave up on (lost STOP, API crash): stop it, it was not paid for.
    if (s.state === "WASHING" && s.booking_id) {
      const ghost = await db.booking.findUnique({ where: { id: s.booking_id } });
      if (ghost && (ghost.status === "FAILED" || ghost.status === "CANCELLED")) {
        this.hub.client.publish(`washly/devices/${s.machine_id}/command`, JSON.stringify({ command_id: `CMD-${randomUUID()}`, machine_id: s.machine_id, action: "STOP" }), { qos: 1 });
        return;
      }
    }
    const m = await db.machine.findUnique({ where: { id: s.machine_id } });
    if (!m?.activeBookingId) return;
    const b = await db.booking.findUnique({ where: { id: m.activeBookingId } });
    if (!b) return;
    if (b.status === "RUNNING" && s.state === "COMPLETED" && s.booking_id === b.id) {
      await db.booking.update({ where: { id: b.id }, data: { status: "COMPLETED", endedAt: new Date() } });
    } else if (b.status === "RUNNING" && s.state === "IDLE") {
      // stopped by an admin / device before finishing => cancel and refund (once; keyed in the ledger)
      await this.refundAndFree(b);
    } else if ((b.status === "COMPLETED" || b.status === "FAILED" || b.status === "CANCELLED") && s.state === "IDLE") {
      await db.machine.updateMany({ where: { id: m.id, activeBookingId: b.id }, data: { activeBookingId: null } });
    }
  }

  /** Owner cancels within the grace window: STOP the device first, refund only once it confirms. */
  async cancel(userId: string, bookingId: string) {
    const b = await db.booking.findUnique({ where: { id: bookingId } });
    if (!b || b.userId !== userId) throw new HttpError(404, "booking not found");
    if (b.status === "CANCELLED") return b; // retried request
    const until = cancelUntil(b);
    if (!until || until.getTime() < Date.now()) throw new HttpError(409, "cancellation window closed");
    const ack = await this.hub.send(b.machineId, { action: "STOP" }).catch((e) => { throw new HttpError(503, e.message); });
    if (!ack.success) throw new HttpError(409, ack.error ?? "stop rejected");
    await this.refundAndFree(b);
    return db.booking.findUniqueOrThrow({ where: { id: bookingId } });
  }

  /** Refund once (unique ledger key), mark CANCELLED, free the machine. Safe to race with onStatus. */
  private async refundAndFree(b: { id: string; userId: string; price: number; machineId: string }) {
    await db.$transaction(async (tx) => {
      await refundTx(tx, b.userId, b.price, b.id);
      await tx.booking.update({ where: { id: b.id }, data: { status: "CANCELLED", endedAt: new Date() } });
      await tx.machine.updateMany({ where: { id: b.machineId, activeBookingId: b.id }, data: { activeBookingId: null } });
    }).catch((e) => { if (!isUnique(e)) throw e; });
  }

  /** Owner confirms laundry removed => device RESET => IDLE => machine freed by onStatus. */
  async collect(userId: string, bookingId: string) {
    const b = await db.booking.findUnique({ where: { id: bookingId } });
    if (!b || b.userId !== userId) throw new HttpError(404, "booking not found");
    if (b.status !== "COMPLETED") throw new HttpError(409, "booking not completed");
    const ack = await this.hub.send(b.machineId, { action: "RESET" }).catch((e) => { throw new HttpError(503, e.message); });
    if (!ack.success) throw new HttpError(409, ack.error ?? "reset rejected");
    return { ok: true };
  }
}
