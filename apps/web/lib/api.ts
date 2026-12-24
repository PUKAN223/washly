// Priority: address saved on this device (/config) > NEXT_PUBLIC_API_URL > same host as the page, port 3001.
// Set only from the /config form, never from a URL parameter: a crafted link must not redirect logins.
const URL_KEY = "washly_api_url";
// A trailing slash would turn every request into "//api/...", which the API answers with "not found".
export const defaultApi = () => (process.env.NEXT_PUBLIC_API_URL ?? (typeof window === "undefined" ? "http://localhost:3001" : `${location.protocol}//${location.hostname}:3001`)).replace(/\/+$/, "");
export const savedApi = () => (typeof window === "undefined" ? null : localStorage.getItem(URL_KEY));
export const API = savedApi() ?? defaultApi();
/** null restores the default. The login token belongs to the old server, so it is dropped. */
export function saveApi(url: string | null) {
  if ((url ?? defaultApi()) !== API) localStorage.removeItem("washly_token");
  if (url) localStorage.setItem(URL_KEY, url); else localStorage.removeItem(URL_KEY);
}
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

const TH: Record<string, string> = {
  "insufficient credits": "เครดิตไม่เพียงพอ", "machine busy": "เครื่องไม่ว่างในขณะนี้", "machine offline": "เครื่องออฟไลน์",
  "invalid credentials": "อีเมลหรือรหัสผ่านไม่ถูกต้อง", "email already registered": "อีเมลนี้ถูกใช้งานแล้ว",
  "payments not configured": "ยังไม่ได้ตั้งค่าการชำระเงิน", "payment provider error": "ระบบชำระเงินขัดข้อง กรุณาลองใหม่", "payment provider unreachable": "เชื่อมต่อระบบชำระเงินไม่ได้", "mock top-up disabled": "ปิดการเติมแบบทดลองแล้ว",
  "machine out of order": "เครื่องเสีย งดใช้งานชั่วคราว",
  "wrong password": "รหัสผ่านปัจจุบันไม่ถูกต้อง",
  "reserved for queue": "ขณะนี้เป็นสิทธิ์ของคิวก่อนหน้า", "machine available now": "เครื่องว่างแล้ว จองได้ทันที",
  "cancellation window closed": "เลยเวลายกเลิกแล้ว",
  "invalid input": "ข้อมูลไม่ถูกต้อง", unauthorized: "กรุณาเข้าสู่ระบบ",
};
export const th = (m: string) => TH[m] ?? (m.startsWith("machine did not confirm") ? "เครื่องไม่ตอบสนอง ระบบคืนเครดิตให้แล้ว" : m);

export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem("washly_token"));

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; idem?: string } = {}): Promise<T> {
  const token = getToken();
  const r = await fetch(`${API}${path}`, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: { ...(opts.body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(opts.idem ? { "idempotency-key": opts.idem } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  }).catch(() => { throw new ApiError(0, "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้"); });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, th(data.error ?? "เกิดข้อผิดพลาด"));
  return data as T;
}

/** Idempotency keys. crypto.randomUUID only exists on https/localhost; plain-http LAN testing needs the fallback. */
export const newKey = () =>
  globalThis.crypto?.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
