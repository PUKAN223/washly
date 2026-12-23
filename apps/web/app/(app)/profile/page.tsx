"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, KeyRound, Loader2, LogOut, Mail, Pencil, Save, Server, UserRound, WashingMachine, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { useApi, type Stats } from "@/lib/hooks";
import LevelBar from "@/components/LevelBar";
import { InstallApp } from "@/components/Pwa";
import Peek from "@/components/Peek";
import { PageHeader, ErrorAlert } from "@/components/app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import UserAvatar, { shrinkPhoto } from "@/components/UserAvatar";
import { cn } from "@/lib/utils";

function Field({ Icon, label, id, ...props }: { Icon: LucideIcon; label: string; id: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label>
      <div className="relative"><Icon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input id={id} className="h-11 pl-10" {...props} /></div>
    </div>
  );
}

function Row({ Icon, label, value }: { Icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Icon className="size-5 shrink-0 text-primary" />
      <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="truncate font-bold">{value}</dd></div>
    </div>
  );
}

/** Mounted only while editing, so every visit starts from the saved values and cancel throws changes away. */
function EditProfile({ close }: { close: () => void }) {
  const { user, update } = useAuth();
  const [name, setName] = useState(user!.name);
  const [email, setEmail] = useState(user!.email);
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrent] = useState("");
  const [avatar, setAvatar] = useState(user!.avatar ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sensitive = email.trim().toLowerCase() !== user!.email || !!password;
  const photoChanged = avatar !== (user!.avatar ?? null);
  const changed = sensitive || photoChanged || name.trim() !== user!.name;

  const photo = async (file?: File) => {
    if (!file) return;
    try { setAvatar(await shrinkPhoto(file)); } catch { toast.error("เปิดรูปนี้ไม่ได้ ลองรูปอื่น"); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      await update({ name: name.trim(), email: email.trim(), ...(photoChanged ? { avatar } : {}), ...(password ? { password } : {}), ...(sensitive ? { currentPassword } : {}) });
      toast.success("บันทึกแล้ว"); close();
    } catch (x: any) { setErr(x.message); setBusy(false); }
  };

  return (
    <form onSubmit={save} className="flex flex-1 flex-col gap-4">
      <div className="flex flex-col items-center gap-2">
        <label className="relative cursor-pointer" aria-label="เปลี่ยนรูปโปรไฟล์">
          <UserAvatar user={{ ...user!, avatar }} className="size-28" />
          <span className="absolute bottom-0 right-0 grid size-9 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground"><Camera className="size-4" /></span>
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <button type="button" className={cn("h-5 text-sm font-bold text-destructive", !avatar && "invisible")} onClick={() => setAvatar(null)}>ลบรูป</button>
      </div>
      <div className="space-y-3 rounded-2xl border bg-card p-4">
        <Field Icon={UserRound} id="name" label="ชื่อ" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} autoComplete="name" />
        <Field Icon={Mail} id="email" label="อีเมล" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        <Field Icon={KeyRound} id="password" label="รหัสผ่านใหม่ (ไม่เปลี่ยนให้เว้นว่าง)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" />
        {sensitive && <Field Icon={KeyRound} id="current" label="รหัสผ่านปัจจุบัน" type="password" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />}
        <ErrorAlert msg={err} />
      </div>
      <div className="mt-auto grid grid-cols-2 gap-3">
        <Button type="button" variant="outline" className="h-12 rounded-2xl" disabled={busy} onClick={close}>ยกเลิก</Button>
        <Button type="submit" className="h-12 rounded-2xl" disabled={!changed || busy}>{busy ? <Loader2 className="animate-spin" /> : <Save />}บันทึก</Button>
      </div>
    </form>
  );
}

export default function Account() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const stats = useApi<Stats>("/api/me/stats", 8000);
  const [editing, setEditing] = useState(false);

  if (editing) return (
    <div className="flex flex-1 flex-col gap-4">
      <PageHeader title="แก้ไขโปรไฟล์" />
      <EditProfile close={() => setEditing(false)} />
    </div>
  );

  return (
    <div className="flex flex-1 flex-col gap-4">
      <PageHeader title="โปรไฟล์" />
      <section className="relative space-y-4 overflow-hidden rounded-2xl border bg-card p-4">
        <div className="flex items-center gap-4 pr-20">
          <UserAvatar user={user} className="size-20" />
          <div className="min-w-0 flex-1"><p className="truncate text-xl font-bold">{user!.name}</p>
            <p className="flex h-5 items-center gap-1.5 text-sm text-muted-foreground"><WashingMachine className="size-4" />{stats.data?.washes ?? "–"} ครั้ง</p></div>
          {/* leaning in from the edge */}
          <Peek pose="side" className="absolute right-0 top-2 w-[4.5rem]" />
        </div>
        <LevelBar stats={stats.data} />
      </section>

      <section className="rounded-2xl border bg-card px-4 py-1">
        <dl className="divide-y">
          <Row Icon={UserRound} label="ชื่อ" value={user!.name} />
          <Row Icon={Mail} label="อีเมล" value={user!.email} />
          <Row Icon={KeyRound} label="รหัสผ่าน" value="••••••••" />
        </dl>
      </section>
      <Button variant="outline" className="h-12 w-full rounded-2xl bg-card" onClick={() => setEditing(true)}><Pencil />แก้ไขโปรไฟล์</Button>

      <div className="mt-auto"><InstallApp /></div>
      <Button asChild variant="outline" className="h-12 w-full rounded-2xl bg-card"><Link href="/config"><Server />ตั้งค่าเซิร์ฟเวอร์</Link></Button>
      <Button variant="outline" className="h-12 w-full rounded-2xl text-destructive" onClick={() => { logout(); router.replace("/login"); }}><LogOut />ออกจากระบบ</Button>
    </div>
  );
}
