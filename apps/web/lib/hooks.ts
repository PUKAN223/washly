"use client";
import { useCallback } from "react";
import { skipToken } from "@reduxjs/toolkit/query";
import { apiSlice } from "./store";

/** Cached, shared and polled through the Redux store. */
export function useApi<T>(path: string | null, pollMs = 0) {
  const q = apiSlice.useGetQuery(path ?? skipToken, { pollingInterval: pollMs, skipPollingIfUnfocused: true });
  const { refetch } = q;
  const reload = useCallback(() => { if (path) refetch(); }, [path, refetch]);
  return { data: (q.currentData as T | undefined) ?? null, error: q.error ? (q.error as { message?: string }).message ?? "error" : null, reload };
}

export type Program = { key: string; nameTh: string; duration: number; price: number; description: string; suitableFor: string };
export type Live = { state: string; connected: boolean; remaining_time: number; progress: number; duration: number } | undefined;
export type MachineInfo = { id: string; name: string; capacityKg: number; busy: boolean; queueLength: number; outOfOrder?: boolean; live?: Live };
export type Stats = { xp: number; washes: number; level: number; levelXp: number; nextXp: number };
export type Line = {
  current: { name: string; isMe: boolean; programKey: string; endsAt: string | null } | null;
  queue: { position: number; name: string; isMe: boolean }[];
};
export type QueueT = { machineId: string; status: "WAITING" | "NOTIFIED"; position: number; expiresAt: string | null };
export type BookingT = { id: string; machineId: string; programKey: string; price: number; duration: number; status: string; createdAt: string; startedAt: string | null; cancelUntil?: string | null };

export const useMachines = (pollMs = 4000) => {
  const r = useApi<MachineInfo[]>("/api/machines", pollMs);
  return { ...r, data: r.data && [...r.data].sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true })) };
};
/** A free-looking machine that is held by a booking or a queue reads as reserved. */
export const stateOf = (m: MachineInfo) =>
  m.outOfOrder ? "ERROR" : !m.live?.connected ? "OFFLINE" : (m.busy || m.queueLength > 0) && m.live.state === "IDLE" ? "RESERVED" : m.live.state;

export const STATE_TH: Record<string, string> = { IDLE: "ว่าง", RESERVED: "ถูกจอง", READY: "พร้อมเริ่ม", WASHING: "กำลังซัก", COMPLETED: "ซักเสร็จ", ERROR: "ขัดข้อง", OFFLINE: "ออฟไลน์" };
export const BOOKING_TH: Record<string, string> = { PENDING: "รอยืนยัน", RUNNING: "กำลังซัก", COMPLETED: "เสร็จสิ้น", CANCELLED: "ยกเลิก (คืนเครดิต)", FAILED: "ไม่สำเร็จ (คืนเครดิต)" };
export const mins = (s: number) => `${Math.round(s / 60)} นาที`;
export const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
export const hhmm = (d: string | number | Date) => new Date(d).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
