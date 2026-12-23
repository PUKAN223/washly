"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { API, defaultApi, saveApi, savedApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

/** Returns the cleaned address, or a message saying why the browser could not use it. */
function parse(raw: string): { url: string } | { error: string } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return { error: "ใส่ที่อยู่ให้ครบ เช่น https://api.example.com" }; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return { error: "ใช้ได้เฉพาะ http หรือ https" };
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  if (location.protocol === "https:" && u.protocol === "http:" && !local) return { error: "เว็บนี้เป็น https จึงต้องใช้ API ที่เป็น https" };
  return { url: (u.origin + u.pathname).replace(/\/+$/, "") };
}

export default function Config() {
  const [value, setValue] = useState("");
  const [current, setCurrent] = useState("");
  const [custom, setCustom] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // localStorage exists only in the browser, so read it after mounting
  useEffect(() => { setValue(API); setCurrent(API); setCustom(!!savedApi()); }, []);

  const test = async () => {
    const p = parse(value);
    if ("error" in p) return setResult({ ok: false, text: p.error });
    setBusy(true); setResult(null);
    try {
      const r = await fetch(`${p.url}/api/programs`, { signal: AbortSignal.timeout(8000) });
      const ok = r.ok && Array.isArray(await r.json());
      setResult({ ok, text: ok ? "เชื่อมต่อได้" : "ที่อยู่นี้ไม่ใช่ WASHLY API" });
    } catch { setResult({ ok: false, text: "เชื่อมต่อไม่ได้" }); }
    setBusy(false);
  };
  const apply = (url: string | null) => { saveApi(url); location.assign("/"); }; // full load so every module picks it up
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parse(value);
    if ("error" in p) return setResult({ ok: false, text: p.error });
    apply(p.url === defaultApi() ? null : p.url);
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">
      <h1 className="text-center text-2xl font-bold">ตั้งค่าเซิร์ฟเวอร์</h1>
      <Card>
        <CardContent>
          <form onSubmit={save} className="space-y-4" noValidate>
            <div className="space-y-2"><Label htmlFor="api">ที่อยู่ API</Label>
              <Input id="api" type="url" inputMode="url" autoCapitalize="none" spellCheck={false} className="h-11" value={value} placeholder="https://api.example.com"
                onChange={(e) => { setValue(e.target.value); setResult(null); }} />
              <p className="break-all text-xs text-muted-foreground">ใช้อยู่: {current}</p>
            </div>
            <p role="status" className={`flex min-h-5 items-center gap-2 text-sm font-bold ${result?.ok ? "text-primary" : "text-destructive"}`}>
              {result && (result.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />)}{result?.text}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" className="h-11" disabled={busy} onClick={test}>{busy && <Loader2 className="animate-spin" />}ทดสอบ</Button>
              <Button type="submit" className="h-11">บันทึก</Button>
            </div>
            {custom && <Button type="button" variant="ghost" className="w-full" onClick={() => apply(null)}>ใช้ค่าเริ่มต้น</Button>}
          </form>
          <p className="mt-3 text-center text-xs text-muted-foreground">เปลี่ยนที่อยู่แล้วต้องเข้าสู่ระบบใหม่ ใช้เฉพาะเซิร์ฟเวอร์ที่คุณเชื่อถือ</p>
        </CardContent>
      </Card>
      <a href="/" className="text-center text-sm font-semibold text-primary">กลับ</a>
    </main>
  );
}
