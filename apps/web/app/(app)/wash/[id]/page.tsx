"use client";
// The one screen: a washing machine. It always shows what is happening and ONE thing to do next.
import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Clock, Coins, ListPlus, Loader2, LogOut, PackageCheck, Play, Plus, Wallet, WashingMachine, X } from "lucide-react";
import { PROGRAM_ICON } from "@/lib/icons";
import { toast } from "sonner";
import { api, newKey } from "@/lib/api";
import { useApi, useMachines, type BookingT, type MachineInfo, type Program, type QueueT, clock, mins, type Line } from "@/lib/hooks";
import WashProgress, { DrumRing, Steps } from "@/components/WashProgress";
import QueueBoard from "@/components/QueueBoard";
import Mascot from "@/components/Mascot";
import { useMachine } from "@/lib/useMachine";
import Door, { type WmState } from "@/components/washer/Door";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ErrorAlert, Loading, PageHeader } from "@/components/app";
import { useNow } from "@/lib/useMyMachines";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { buzz } from "@/lib/feel";
import Bubbles from "@/components/Bubbles";
import CountUp from "@/components/CountUp";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const machines = useMachines(3000);
  const machine = machines.data?.find((x) => x.id === id);
  if (machine?.outOfOrder) return (
    <div className="flex flex-1 flex-col gap-4">
      <PageHeader title={machine.id} back="/wash" />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <Mascot pose="sad" className="size-44" />
        <p className="text-xl font-bold">เครื่องเสีย</p><p className="text-sm text-muted-foreground">งดใช้งานชั่วคราว</p>
      </div>
      <Button asChild size="lg" className="h-14 w-full rounded-2xl text-lg"><Link href="/wash">เลือกเครื่องอื่น</Link></Button>
    </div>
  );
  if (machine) return <Panel key={id} machine={machine} reload={machines.reload} />;
  if (machines.data) return <div className="space-y-4"><PageHeader title="ไม่พบเครื่องนี้" back="/wash" /></div>;
  return machines.error ? <ErrorAlert msg="เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต" /> : <Loading />;
}

function Panel({ machine, reload }: { machine: MachineInfo; reload: () => void }) {
  const wallet = useApi<{ available: number }>("/api/wallet", 8000);
  const programs = useApi<Program[]>("/api/programs");
  const bookings = useApi<BookingT[]>("/api/bookings", 3000);
  const queue = useApi<QueueT[]>("/api/queue", 4000);
  const line = useApi<Line>(`/api/machines/${machine.id}/line`, 3000);
  const { m: sse, live, rem: ticking } = useMachine(machine.id);
  const [pick, setPick] = useState("normal");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const idem = useRef(""); // one key per confirmation: double taps and retries never charge twice
  const clockNow = useNow();

  // If the stream is not up (not yet, or it dropped) use the polled value: a short drop must not flash "offline".
  const streaming = live && !!sse;
  const now = streaming ? sse! : machine.live;
  const rem = streaming ? ticking : now?.remaining_time ?? 0;
  const connected = !!now?.connected;
  const state = (connected ? now!.state : "OFFLINE") as WmState;
  const latest = bookings.data?.find((b) => b.machineId === machine.id && (b.status === "RUNNING" || b.status === "COMPLETED"));
  const running = latest?.status === "RUNNING" ? latest : undefined;
  const finished = latest?.status === "COMPLETED" && machine.busy && state === "COMPLETED" ? latest : undefined;
  const detail = useApi<BookingT>(running ? `/api/bookings/${running.id}` : null, 5000);
  const mine = queue.data?.find((q) => q.machineId === machine.id);
  const free = state === "IDLE" && !machine.busy && (machine.queueLength === 0 || mine?.status === "NOTIFIED");
  const actual = state === "OFFLINE" ? "offline" : running ? "running" : finished ? "finished" : free ? "free" : "busy";
  // After my own start/collect the stream, bookings and machine list catch up at different moments.
  // Stay on the screen I was on until they agree, instead of flashing "machine not free".
  const [pending, setPending] = useState<"start" | "collect" | null>(null);
  const settled = actual === "offline" || (pending === "start" ? !!running : free);
  const mode = !pending || settled ? actual : pending === "start" ? "free" : "finished";
  useEffect(() => { if (pending && settled) setPending(null); }, [pending, settled]);
  useEffect(() => { if (!pending) return; const t = setTimeout(() => setPending(null), 8000); return () => clearTimeout(t); }, [pending]);

  useEffect(() => { if (mode === "finished") buzz([120, 80, 120]); }, [mode]);

  const program = programs.data?.find((p) => p.key === pick);
  const balance = wallet.data?.available;
  const short = !!program && balance !== undefined && balance < program.price;
  const washing = state === "WASHING";
  const progress = washing && now?.duration ? Math.round(100 * (1 - rem / now.duration)) : state === "COMPLETED" ? 100 : 0;
  const cancelLeft = running && detail.data?.id === running.id && detail.data.cancelUntil ? Math.ceil((new Date(detail.data.cancelUntil).getTime() - Date.now()) / 1000) : 0;

  const refresh = () => { reload(); bookings.reload(); wallet.reload(); queue.reload(); line.reload(); };
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try { await fn(); buzz(); toast.success(ok); } catch (e: any) { setPending(null); toast.error(e.message); } finally { setBusy(false); refresh(); }
  };
  const start = async () => {
    if (!program || busy) return;
    setBusy(true); setErr(null); setPending("start");
    try { await api("/api/bookings", { body: { machine_id: machine.id, program: program.key }, idem: idem.current }); setOpen(false); buzz(60); toast.success("เครื่องเริ่มซักแล้ว"); refresh(); }
    catch (e: any) { setPending(null); setErr(e.message); } finally { setBusy(false); }
  };

  // my turn: how long I still have to start before it passes to the next person
  const turnLeft = mine?.status === "NOTIFIED" && mine.expiresAt ? Math.max(0, Math.ceil((new Date(mine.expiresAt).getTime() - clockNow) / 1000)) : null;
  const title = { offline: "เครื่องออฟไลน์", running: "กำลังซัก", finished: "ซักเสร็จแล้ว", free: turnLeft !== null ? `ถึงคิวคุณ · ${clock(turnLeft)}` : "เลือกโปรแกรม", busy: mine ? "อยู่ในคิวแล้ว" : "เครื่องไม่ว่าง" }[mode];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <header className="flex h-12 items-center gap-2">
        <Link href="/wash" aria-label="เลือกเครื่องอื่น" className="-ml-2 grid size-11 place-items-center"><ArrowLeft className="size-6" /></Link>
        <h1 className="min-w-0 flex-1 truncate text-xl font-bold">{title}</h1>
        <Link href="/wallet" className="flex h-10 items-center gap-2 rounded-full border bg-card px-4 text-sm font-bold tabular-nums" aria-label="เครดิตคงเหลือ"><Coins className="size-4 text-amber-500" /><CountUp value={balance} /></Link>
      </header>
      {mode === "finished" && <Bubbles />}

      {mode === "busy" ? <QueueBoard line={line.data} rem={rem} washing={washing} progress={progress} done={state === "COMPLETED"} />
      : mode === "running" || mode === "finished" ? (() => {
        const b = (running ?? finished ?? latest)!;
        return <WashProgress state={state} rem={rem} progress={progress} done={mode === "finished" || state === "COMPLETED"} line={line.data}
          program={{ name: programs.data?.find((p) => p.key === b.programKey)?.nameTh ?? "–", Icon: PROGRAM_ICON[b.programKey] ?? PROGRAM_ICON.normal, price: b.price }} />;
      })() : (
        // idle: same drum, steps and type scale as the washing screen
        <div className="flex flex-1 flex-col justify-center gap-4 [--drum:30dvh]">
          <DrumRing state={state} pct={0} />
          <div aria-live="polite" className="text-center">
            <p className={cn("text-5xl font-extrabold tabular-nums tracking-tight", mode === "offline" && "text-muted-foreground")}>{mode === "offline" ? "ออฟไลน์" : program ? mins(program.duration) : "–"}</p>
            <p className="mt-1 h-5 truncate text-sm text-muted-foreground">{mode === "offline" ? `${machine.id} ยังไม่เชื่อมต่อ` : `${machine.id} · ${program?.suitableFor ?? ""}`}</p>
          </div>
          <Steps step={mode === "offline" ? -1 : 0} />
        </div>
      )}

      <div className={cn("flex shrink-0 flex-col justify-end gap-3", mode === "busy" ? "sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] bg-background pb-1 pt-2" : mode === "running" || mode === "finished" ? "h-14" : "h-[10.75rem]")}>
        {mode === "free" && <>
          <div role="radiogroup" aria-label="โปรแกรมซัก" className="grid grid-cols-4 gap-2">
            {!programs.data ? <Skeleton className="col-span-4 h-24 rounded-2xl" /> : programs.data.map((p) => { const Icon = PROGRAM_ICON[p.key] ?? PROGRAM_ICON.normal; return (
              <button key={p.key} role="radio" aria-checked={pick === p.key} onClick={() => setPick(p.key)}
                className={cn("flex flex-col items-center gap-1 rounded-2xl border-2 py-3 transition-colors", pick === p.key ? "border-primary bg-secondary" : "border-transparent bg-card")}>
                <Icon className={cn("size-6", pick === p.key ? "text-primary" : "text-slate-500")} />
                <span className="text-xs font-bold">{p.nameTh}</span>
                <span className={cn("flex items-center gap-1 text-sm font-bold tabular-nums", pick === p.key && "text-primary")}><Coins className="size-3.5 text-amber-500" />{p.price}</span>
              </button>); })}
          </div>
          {short
            ? <Button asChild size="lg" className="h-14 w-full rounded-2xl text-lg"><Link href="/wallet"><Plus />เติมเครดิต</Link></Button>
            : <Button size="lg" className="h-14 w-full rounded-2xl text-lg" disabled={!program || balance === undefined || !!pending} onClick={() => { idem.current = newKey(); setErr(null); setOpen(true); }}><Play />เริ่มซัก</Button>}
        </>}

        {mode === "running" && cancelLeft > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild><Button variant="ghost" className="h-12 w-full rounded-2xl text-destructive" disabled={busy}><X />ยกเลิกการซัก ({cancelLeft})</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader><AlertDialogTitle>ยกเลิกการซัก?</AlertDialogTitle><AlertDialogDescription>คืน {running!.price} เครดิต</AlertDialogDescription></AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>ซักต่อ</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => run(() => api(`/api/bookings/${running!.id}/cancel`, { method: "POST", body: {} }), "ยกเลิกแล้ว คืนเครดิตเรียบร้อย")}>ยืนยันยกเลิก</AlertDialogAction></AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        {mode === "finished" && <Button size="lg" className="h-14 w-full rounded-2xl text-lg" disabled={busy || !!pending}
          onClick={() => { setPending("collect"); run(() => api(`/api/bookings/${finished!.id}/collect`, { method: "POST", body: {} }), "ขอบคุณที่ใช้บริการ"); }}>{busy ? <Loader2 className="animate-spin" /> : <PackageCheck />}นำผ้าออกแล้ว</Button>}

        {mode === "busy" && !line.data?.current?.isMe && <p className="text-center text-xs text-muted-foreground">ถึงคิวแล้วจะแจ้งเตือน และต้องเริ่มภายใน 3 นาที</p>}
        {mode === "busy" && !line.data?.current?.isMe && (mine
          ? <AlertDialog>
              <AlertDialogTrigger asChild><Button variant="outline" className="h-12 w-full rounded-2xl" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <LogOut />}ออกจากคิว</Button></AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader><AlertDialogTitle>ออกจากคิว?</AlertDialogTitle><AlertDialogDescription>ลำดับที่ {mine.position} ของคุณจะหายไป</AlertDialogDescription></AlertDialogHeader>
                <AlertDialogFooter><AlertDialogCancel>รอต่อ</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => run(() => api(`/api/machines/${machine.id}/queue`, { method: "DELETE" }), "ออกจากคิวแล้ว")}>ออกจากคิว</AlertDialogAction></AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          : <Button size="lg" className="h-14 w-full rounded-2xl text-lg" disabled={busy} onClick={() => {
              if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission();
              run(() => api(`/api/machines/${machine.id}/queue`, { method: "POST" }), "เข้าคิวแล้ว จะแจ้งเตือนเมื่อถึงคิว");
            }}>{busy ? <Loader2 className="animate-spin" /> : <ListPlus />}เข้าคิว</Button>)}
      </div>

      <Drawer open={open} onOpenChange={(v) => !busy && setOpen(v)}>
        <DrawerContent>
          {program && <div className="mx-auto w-full max-w-md">
            <DrawerHeader><DrawerTitle>ยืนยันเริ่มซัก</DrawerTitle><DrawerDescription>ใส่ผ้าและปิดประตูก่อนยืนยัน</DrawerDescription></DrawerHeader>
            <div className="space-y-3 px-4 text-sm">
              {([[WashingMachine, "เครื่อง", machine.id], [PROGRAM_ICON[program.key] ?? PROGRAM_ICON.normal, "โปรแกรม", program.nameTh], [Clock, "เวลา", mins(program.duration)], [Coins, "ราคา", program.price], [Wallet, "คงเหลือ", balance ?? "–"]] as const).map(([Icon, k, v]) =>
                <div key={k} className="flex items-center justify-between"><span className="flex items-center gap-2 text-muted-foreground"><Icon className="size-4" />{k}</span><span className="font-bold tabular-nums">{v}</span></div>)}
              <Separator />
              <div className="flex justify-between text-base"><span className="flex items-center gap-2"><Wallet className="size-4" />หลังจอง</span><span className="font-bold tabular-nums text-success">{balance !== undefined ? balance - program.price : "–"}</span></div>
              <ErrorAlert msg={err} />
            </div>
            <DrawerFooter>
              <Button size="lg" className="h-12" onClick={start} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Play />}{busy ? "กำลังสั่งเครื่อง…" : "ยืนยันเริ่มซัก"}</Button>
              <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>ยกเลิก</Button>
            </DrawerFooter>
          </div>}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
