"use client";
import Link from "next/link";
import { ChevronRight, CircleCheck, Coins, Plus , WashingMachine } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useApi, useMachines, stateOf, type BookingT, type Stats } from "@/lib/hooks";
import MachineTile from "@/components/MachineTile";
import HomeHero from "@/components/HomeHero";
import { InstallApp } from "@/components/Pwa";
import { Progress } from "@/components/ui/progress";
import BookingList from "@/components/BookingList";
import { ErrorAlert, Empty } from "@/components/app";
import UserAvatar from "@/components/UserAvatar";
import { Skeleton } from "@/components/ui/skeleton";
import CountUp from "@/components/CountUp";

export default function Home() {
  const { user } = useAuth();
  const wallet = useApi<{ available: number }>("/api/wallet", 8000);
  const stats = useApi<Stats>("/api/me/stats", 8000);
  const machines = useMachines();
  const bookings = useApi<BookingT[]>("/api/bookings", 5000);
  const list = machines.data ?? [];
  const free = list.filter((m) => stateOf(m) === "IDLE").length;
  // mine = washing now, or finished and still inside the drum
  const isMine = (id: string) => {
    const last = bookings.data?.find((b) => b.machineId === id && (b.status === "RUNNING" || b.status === "COMPLETED"));
    const m = list.find((x) => x.id === id)!;
    return last?.status === "RUNNING" || (last?.status === "COMPLETED" && m.busy && m.live?.state === "COMPLETED");
  };
  const myId = list.find((m) => isMine(m.id))?.id;
  const anyMine = !!myId;
  const ready = list.some((m) => isMine(m.id) && m.live?.state === "COMPLETED"); // my laundry is waiting
  const ordered = [...list].sort((a, b) => Number(isMine(b.id)) - Number(isMine(a.id))); // my machines first

  return (
    <div className="space-y-4">
      {/* who I am (top left) and what I can spend (top right) */}
      <header className="flex h-14 items-center gap-3">
        <Link href="/profile" aria-label="โปรไฟล์" className="flex min-w-0 flex-1 items-center gap-3">
          <UserAvatar user={user} />
          <div className="w-36 min-w-0 space-y-1">
            <p className="truncate font-bold leading-tight">{user?.name}</p>
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-xs font-bold text-primary">Lv.{stats.data?.level ?? "–"}</span>
              <Progress aria-label="XP" className="h-1.5" value={stats.data ? Math.round((100 * (stats.data.xp - stats.data.levelXp)) / (stats.data.nextXp - stats.data.levelXp)) : 0} />
            </div>
          </div>
        </Link>
        <Link href="/wallet" aria-label="เครดิตคงเหลือ และเติมเครดิต" className="flex h-11 shrink-0 items-center gap-2 rounded-full border bg-card pl-3 pr-1.5 font-bold tabular-nums">
          <Coins className="size-5 text-amber-500" /><CountUp value={wallet.data?.available} />
          <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground"><Plus className="size-4" /></span>
        </Link>
      </header>

      {ready ? <HomeHero pose="done" title="ซักเสร็จแล้ว" action="ไปรับผ้า" href={`/wash/${myId}`} />
        : anyMine ? <HomeHero pose="washing" title="ผ้าของคุณกำลังซัก" action="ดูเวลา" href={`/wash/${myId}`} />
        : list.length && !free ? <HomeHero pose="waiting" title="ตอนนี้ไม่มีเครื่องว่าง" action="ดูคิว" href="/wash" />
        : <HomeHero pose="hello" title={list.length ? `ว่าง ${free} เครื่อง` : "กำลังดูเครื่องว่าง…"} action="เริ่มซัก" href="/wash" />}

      <InstallApp dismissible />

      <div className="flex h-7 items-center justify-between">
        <h2 className="text-lg font-bold">เครื่องซัก</h2>
        {machines.data && <p className="flex items-center gap-1.5 text-sm font-bold text-success" aria-label={`ว่าง ${free} จาก ${list.length} เครื่อง`}><CircleCheck className="size-4" />{free}/{list.length}</p>}
      </div>
      {!machines.data ? (machines.error ? <ErrorAlert msg="เชื่อมต่อระบบไม่ได้" /> : <Skeleton className="h-[10.25rem] rounded-2xl" />) :
        <div className="grid grid-cols-2 gap-3">{ordered.map((m) => <MachineTile key={m.id} machine={m} mine={isMine(m.id)} wide={list.length === 1} />)}</div>}

      {bookings.data && <section className="space-y-3">
        <div className="flex h-8 items-center justify-between"><h2 className="text-lg font-bold">ล่าสุด</h2>{!!bookings.data.length && <Link href="/history" aria-label="ดูทั้งหมด" className="grid size-8 place-items-center"><ChevronRight className="size-5" /></Link>}</div>
        {bookings.data.length ? <BookingList items={bookings.data.slice(0, 3)} />
          : <div className="rounded-2xl border bg-card"><Empty mascot={false} icon={WashingMachine} text="ยังไม่มีประวัติ ซักครั้งแรกกันเลย" /></div>}
      </section>}
    </div>
  );
}
