// PromptPay intents that have no result yet. The member may close the QR sheet (or the whole app)
// before paying, so the wallet page asks again: that request is what adds the credit without a webhook.
import { api } from "@/lib/api";

const KEY = "washly_pending_payments";
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
const write = (ids: string[]) => localStorage.setItem(KEY, JSON.stringify(ids.slice(-5)));

export const addPending = (id: string) => write([...read().filter((x) => x !== id), id]);
export const dropPending = (id: string) => write(read().filter((x) => x !== id));

/** Returns how much credit arrived since last time. */
export async function settlePending() {
  let paid = 0;
  for (const id of read()) {
    try {
      const p = await api<{ status: string; amount: number }>(`/api/payments/${id}`);
      if (p.status === "succeeded") paid += p.amount;
      if (p.status === "succeeded" || p.status === "canceled") dropPending(id);
    } catch { /* offline, or another account's payment: ask again later */ }
  }
  return paid;
}
