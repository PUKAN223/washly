"use client";
import Peek from "@/components/Peek";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { ErrorAlert } from "./app";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { login, register } = useAuth();
  const router = useRouter();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { isLogin ? await login(f.email, f.password) : await register(f.name, f.email, f.password); router.replace("/"); }
    catch (x: any) { setErr(x.message); setBusy(false); }
  };
  const bind = (k: keyof typeof f) => ({ id: k, value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }), required: true, className: "h-11" });
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6">
      <p className="text-center text-3xl font-bold italic tracking-tight text-primary">WASHLY</p>
      <div>
      {/* hands over the top edge of the form */}
      <Peek pose="peek" className="relative z-10 mx-auto block w-36" />
      <Card>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {!isLogin && <div className="space-y-2"><Label htmlFor="name">ชื่อ</Label><Input {...bind("name")} maxLength={80} autoComplete="name" /></div>}
            <div className="space-y-2"><Label htmlFor="email">อีเมล</Label><Input {...bind("email")} type="email" autoComplete="email" inputMode="email" /></div>
            <div className="space-y-2"><Label htmlFor="password">รหัสผ่าน</Label>
              <div className="relative">
                <Input {...bind("password")} type={show ? "text" : "password"} minLength={isLogin ? 1 : 8} autoComplete={isLogin ? "current-password" : "new-password"} className="h-11 pr-11" />
                <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1" onClick={() => setShow(!show)} aria-label={show ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}>{show ? <EyeOff /> : <Eye />}</Button>
              </div>
              {!isLogin && <p className="text-xs text-muted-foreground">อย่างน้อย 8 ตัวอักษร</p>}
            </div>
            <ErrorAlert msg={err} />
            <Button type="submit" size="lg" className="h-11 w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{isLogin ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}</Button>
          </form>
        </CardContent>
      </Card>
      </div>
      <p className="text-center text-sm text-muted-foreground">{isLogin ? "ยังไม่มีบัญชี?" : "มีบัญชีแล้ว?"} <Link href={isLogin ? "/register" : "/login"} className="font-semibold text-primary">{isLogin ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}</Link></p>
      <Link href="/config" className="text-center text-xs text-muted-foreground underline">ตั้งค่าเซิร์ฟเวอร์</Link>
    </main>
  );
}
