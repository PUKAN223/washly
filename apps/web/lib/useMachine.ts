"use client";
import { useEffect, useState } from "react";

export type Machine = {
  machine_id: string; state: string; program: string | null; duration: number;
  remaining_time: number; progress: number; booking_id: string | null; connected: boolean;
};
import { API } from "./api";
export { API };

/** Live machine state via SSE. The countdown between messages is display-only interpolation;
 *  every server message (from the ESP) overrides it, so the ESP stays authoritative. */
export function useMachine(id: string) {
  const [m, setM] = useState<Machine | null>(null);
  const [live, setLive] = useState(false);
  const [rem, setRem] = useState(0);
  useEffect(() => {
    const es = new EventSource(`${API}/api/machines/${id}/events`);
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);           // EventSource auto-reconnects
    es.onmessage = (e) => { const s = JSON.parse(e.data) as Machine; setM(s); setRem(s.remaining_time); };
    return () => es.close();
  }, [id]);
  useEffect(() => {
    if (m?.state !== "WASHING") return;
    const t = setInterval(() => setRem((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, [m]);
  return { m, live, rem };
}
export const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
