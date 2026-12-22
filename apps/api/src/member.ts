import { db } from "./db";
import type { MachineHub } from "./machines";

/** XP is derived from finished washes (1 credit spent = 1 XP), so it can never drift from the bookings.
 *  Level n starts at 50·n·(n−1) XP: 0, 100, 300, 600, 1000, … */
export const levelOf = (xp: number) => {
  let level = 1;
  while (xp >= 50 * (level + 1) * level) level++;
  return { level, levelXp: 50 * level * (level - 1), nextXp: 50 * (level + 1) * level };
};

export async function stats(userId: string) {
  const r = await db.booking.aggregate({ where: { userId, status: "COMPLETED" }, _sum: { price: true }, _count: true });
  const xp = r._sum.price ?? 0;
  return { xp, washes: r._count, ...levelOf(xp) };
}

/** Other members only ever see the first two characters of a name. */
export const mask = (name: string) => [...new Intl.Segmenter("th").segment(name.trim())].slice(0, 2).map((s) => s.segment).join("") + "•••";

/** Who is washing, when it ends, and who waits next. `viewerId` is empty for the machine's own display. */
export async function line(hub: MachineHub, machineId: string, viewerId = "") {
  const machine = await db.machine.findUnique({ where: { id: machineId }, select: { activeBookingId: true } });
  const booking = machine?.activeBookingId ? await db.booking.findUnique({ where: { id: machine.activeBookingId }, include: { user: { select: { name: true } } } }) : null;
  const entries = await db.queueEntry.findMany({ where: { machineId, activeKey: { not: null } }, orderBy: { seq: "asc" } });
  const users = await db.user.findMany({ where: { id: { in: entries.map((e) => e.userId) } }, select: { id: true, name: true } });
  const who = (id: string, name: string) => ({ isMe: id === viewerId, name: id === viewerId ? name : mask(name) });
  const live = hub.machines.get(machineId);
  return {
    current: booking && {
      ...who(booking.userId, booking.user.name), programKey: booking.programKey,
      // the ESP owns the timer; this is its remaining time turned into a clock time
      endsAt: live?.connected && live.state === "WASHING" ? new Date(Date.now() + live.remaining_time * 1000) : null,
    },
    queue: entries.map((e, i) => ({ position: i + 1, ...who(e.userId, users.find((u) => u.id === e.userId)?.name ?? "?") })),
  };
}
