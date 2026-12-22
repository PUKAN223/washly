"use client";
import { useEffect, useRef, useState } from "react";
import { API, type Machine } from "./useMachine";

export type Link = "connecting" | "live" | "down" | "unauthorized";

/** SSE with manual reconnect (exponential backoff). EventSource gives up for good on HTTP errors,
 *  so we always rebuild it ourselves. Every message from the backend re-syncs the timer. */
export function useSimulator(id: string, token: string | null) {
  const [m, setM] = useState<Machine | null>(null);
  const [link, setLink] = useState<Link>("connecting");
  const [rem, setRem] = useState(0);
  const [lastMsg, setLastMsg] = useState(0);
  const stateRef = useRef<string>("");

  useEffect(() => {
    if (!token) return;
    let es: EventSource | null = null, timer: ReturnType<typeof setTimeout>, delay = 1000, dead = false;
    const open = () => {
      setLink((l) => (l === "live" ? l : "connecting"));
      const url = `${API}/api/simulator/${id}?token=${encodeURIComponent(token)}`;
      es = new EventSource(url);
      es.onopen = () => { setLink("live"); delay = 1000; };
      es.onmessage = (e) => { const s = JSON.parse(e.data) as Machine; setM(s); setRem(s.remaining_time); setLastMsg(Date.now()); };
      es.onerror = () => {
        es?.close(); setLink("down");
        // distinguish a revoked/invalid pairing token (401) from a plain network failure
        const ac = new AbortController();
        fetch(url, { signal: ac.signal }).then((r) => { ac.abort(); if (r.status === 401) { dead = true; setLink("unauthorized"); } }).catch(() => {});
        if (!dead) { timer = setTimeout(open, delay); delay = Math.min(delay * 2, 15000); }
      };
    };
    open();
    return () => { dead = true; clearTimeout(timer); es?.close(); };
  }, [id, token]);

  useEffect(() => {
    stateRef.current = m?.state ?? "";
    if (m?.state !== "WASHING") return;
    const t = setInterval(() => setRem((r) => Math.max(0, r - 1)), 1000);
    return () => clearInterval(t);
  }, [m]);

  return { m, link, rem, lastMsg };
}
