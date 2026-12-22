"use client";
import { useEffect, useState } from "react";
import { useApi, useMachines, stateOf, type BookingT, type MachineInfo, type QueueT } from "./hooks";

/** What this machine means to me right now. */
export type Mine = "turn" | "collect" | "washing" | "queued" | null;
export type MyMachine = MachineInfo & { state: string; mine: Mine; position?: number; expiresAt?: string | null; waitMin: number | null };

const RANK = { turn: 0, collect: 1, washing: 2, queued: 3 };

export function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

/** All machines with my relationship to each, the ones needing me first, then free, then shortest wait. */
export function useMyMachines() {
  const machines = useMachines(3000);
  const bookings = useApi<BookingT[]>("/api/bookings", 4000);
  const queue = useApi<QueueT[]>("/api/queue", 4000);
  const list: MyMachine[] | null = machines.data && machines.data.map((m) => {
    const state = stateOf(m);
    const last = bookings.data?.find((b) => b.machineId === m.id && (b.status === "RUNNING" || b.status === "COMPLETED"));
    const q = queue.data?.find((e) => e.machineId === m.id);
    const mine: Mine = q?.status === "NOTIFIED" ? "turn"
      : last?.status === "COMPLETED" && m.busy && m.live?.state === "COMPLETED" ? "collect"
      : last?.status === "RUNNING" ? "washing" : q ? "queued" : null;
    const waitMin = m.live?.state === "WASHING" ? Math.max(1, Math.ceil(m.live.remaining_time / 60)) : null;
    return { ...m, state, mine, position: q?.position, expiresAt: q?.expiresAt, waitMin };
  }).sort((a, b) =>
    (a.mine ? RANK[a.mine] : 9) - (b.mine ? RANK[b.mine] : 9) ||
    Number(!!a.outOfOrder) - Number(!!b.outOfOrder) || Number(a.state === "OFFLINE") - Number(b.state === "OFFLINE") ||
    Number(b.state === "IDLE") - Number(a.state === "IDLE") ||
    a.queueLength - b.queueLength || (a.waitMin ?? 999) - (b.waitMin ?? 999));
  return { list, error: machines.error };
}
