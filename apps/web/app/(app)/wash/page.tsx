"use client";
// Step 1 of washing: which machine? Shows for each one whether I can use it now, how long to wait,
// and where I already stand.
import Link from "next/link";
import { ChevronRight, CircleCheck, Clock, PackageCheck, Users, WifiOff, Wrench } from "lucide-react";
import { useMyMachines, useNow, type MyMachine } from "@/lib/useMyMachines";
import { STATE_ICON } from "@/lib/icons";
import { clock } from "@/lib/hooks";
import { WasherArt } from "@/components/art";
import Peek from "@/components/Peek";
import { PageHeader, ErrorAlert } from "@/components/app";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function status(m: MyMachine, now: number): { text: string; tone: string; Icon: typeof Clock } {
  if (m.outOfOrder) return { text: "เครื่องเสีย · งดใช้งาน", tone: "text-destructive", Icon: Wrench };
  if (m.mine === "turn") return { text: `ถึงคิวคุณ · เหลือ ${clock(Math.max(0, Math.ceil((new Date(m.expiresAt ?? now).getTime() - now) / 1000)))}`, tone: "text-success", Icon: CircleCheck };
  if (m.mine === "collect") return { text: "ซักเสร็จ มารับผ้า", tone: "text-success", Icon: PackageCheck };
  if (m.mine === "washing") return { text: m.waitMin ? `ผ้าคุณ · อีก ${m.waitMin} นาที` : "กำลังซักผ้าคุณ", tone: "text-primary", Icon: STATE_ICON.WASHING };
  if (m.state === "OFFLINE") return { text: "ใช้งานไม่ได้ชั่วคราว", tone: "text-muted-foreground", Icon: WifiOff };
  if (m.mine === "queued") return { text: m.position === 1 ? "คุณเป็นคิวถัดไป" : `คุณอยู่คิวที่ ${m.position}`, tone: "text-primary", Icon: Users };
  if (m.state === "IDLE") return { text: "ว่าง ใช้ได้เลย", tone: "text-success", Icon: CircleCheck };
  if (m.waitMin) return { text: `เสร็จรอบนี้ใน ${m.waitMin} นาที`, tone: "text-warning", Icon: Clock };
  if (m.state === "COMPLETED") return { text: "รอเจ้าของเก็บผ้า", tone: "text-warning", Icon: Clock };
  return { text: "มีคนจองอยู่", tone: "text-warning", Icon: Clock };
}

function Row({ m, now }: { m: MyMachine; now: number }) {
  const { text, tone, Icon } = status(m, now);
  const off = m.outOfOrder || (m.state === "OFFLINE" && !m.mine);
  const body = <>
    <WasherArt className="h-20 shrink-0" tone={off ? "#94a3b8" : "#1677ff"} />
    <div className="min-w-0 flex-1 space-y-1">
      <p className="text-lg font-bold">{m.id} <span className="text-xs font-normal text-muted-foreground">{m.capacityKg} กก.</span></p>
      <p className={cn("flex items-center gap-1.5 text-sm font-bold tabular-nums", tone)}><Icon className="size-4 shrink-0" />{text}</p>
      <p className="flex h-4 items-center gap-1 text-xs text-muted-foreground">{m.queueLength > 0 && <><Users className="size-3.5" />คิว {m.queueLength} คน</>}</p>
    </div>
    {!off && <ChevronRight className="size-5 shrink-0 text-muted-foreground" />}
  </>;
  const cls = cn("flex items-center gap-4 rounded-2xl border-2 bg-card p-4", m.mine ? "border-primary bg-secondary" : "border-transparent");
  return off ? <div aria-disabled className={cn(cls, "opacity-60")}>{body}</div> : <Link href={`/wash/${m.id}`} className={cls}>{body}</Link>;
}

export default function PickMachine() {
  const { list, error } = useMyMachines();
  const now = useNow();
  const mine = list?.filter((m) => m.mine) ?? [], others = list?.filter((m) => !m.mine) ?? [];
  const free = list?.filter((m) => m.state === "IDLE").length ?? 0;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <PageHeader title="เลือกเครื่อง" />
      {!list ? (error ? <ErrorAlert msg="เชื่อมต่อระบบไม่ได้" /> : <Skeleton className="h-28 rounded-2xl" />) : <>
        {!!mine.length && <section className="space-y-2"><h2 className="text-sm font-bold text-muted-foreground">ของฉัน</h2>{mine.map((m) => <Row key={m.id} m={m} now={now} />)}</section>}
        {!!others.length && <section className="space-y-2">
          <h2 className="flex justify-between text-sm font-bold text-muted-foreground">{mine.length ? "เครื่องอื่น" : "ทุกเครื่อง"}<span className="text-success">ว่าง {free}/{list.length}</span></h2>
          {others.map((m) => <Row key={m.id} m={m} now={now} />)}
        </section>}
      </>}
      {list && list.length <= 2 && <div className="mt-auto flex h-32 items-center overflow-hidden rounded-2xl bg-secondary pl-5">
        <p className="flex-1 text-sm font-bold text-primary">{free ? "เลือกเครื่องที่ว่างได้เลย" : "เข้าคิวไว้ เดี๋ยวบอกเมื่อถึงคิว"}</p>
        <Peek pose={free ? "point" : "rest"} className="mr-3 w-36 self-end" />
      </div>}
    </div>
  );
}
