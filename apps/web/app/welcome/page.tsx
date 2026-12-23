"use client";
// First visit only: what the app does, one idea per screen, then log in.
import { useState } from "react";
import { useRouter } from "next/navigation";
import Mascot, { type Pose } from "@/components/Mascot";
import { Button } from "@/components/ui/button";
import { WELCOMED_KEY } from "@/lib/welcome";
import { cn } from "@/lib/utils";

const SLIDES: { pose: Pose; title: string; text: string }[] = [
  { pose: "hello", title: "เช็กเครื่องว่างจากห้อง", text: "ดูได้ทันทีว่าเครื่องไหนว่าง ไม่ต้องเดินลงไปดู" },
  { pose: "waiting", title: "เครื่องไม่ว่าง ก็เข้าคิวไว้", text: "ถึงคิวแล้วแอปจะแจ้งเตือน" },
  { pose: "coin", title: "จ่ายด้วยเครดิต", text: "เติมเครดิต เลือกโปรแกรม แล้วกดเริ่มซักได้เลย" },
  { pose: "done", title: "รู้ว่าผ้าเสร็จเมื่อไร", text: "ดูเวลาที่เหลือ แล้วค่อยลงไปรับผ้า" },
];

export default function Welcome() {
  const router = useRouter();
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;
  const finish = () => { localStorage.setItem(WELCOMED_KEY, "1"); router.replace("/login"); };
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col p-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex h-11 items-center justify-between">
        <p className="text-xl font-bold italic tracking-tight text-primary">WASHLY</p>
        <button type="button" onClick={finish} className={cn("h-11 px-2 text-sm font-bold text-muted-foreground", last && "invisible")}>ข้าม</button>
      </div>
      <section aria-live="polite" className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <Mascot pose={SLIDES[i].pose} className="size-56" />
        <h1 className="text-2xl font-extrabold">{SLIDES[i].title}</h1>
        <p className="min-h-12 text-muted-foreground">{SLIDES[i].text}</p>
      </section>
      <div className="mb-5 flex justify-center gap-2" aria-label={`หน้า ${i + 1} จาก ${SLIDES.length}`}>
        {SLIDES.map((s, n) => <span key={s.pose} className={cn("h-2 rounded-full transition-all", n === i ? "w-6 bg-primary" : "w-2 bg-secondary")} />)}
      </div>
      <Button size="lg" className="h-14 w-full rounded-2xl text-lg" onClick={() => (last ? finish() : setI(i + 1))}>{last ? "เข้าสู่ระบบ" : "ถัดไป"}</Button>
    </main>
  );
}
