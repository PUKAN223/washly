// Everything a member needs about a busy machine: when it frees up, who is in line, and where they stand.
import { Check, Clock, UserRound } from "lucide-react";
import { clock, hhmm, type Line } from "@/lib/hooks";
import Peek from "@/components/Peek";
import { cn } from "@/lib/utils";

function Step({ badge, name, note, tone }: { badge: React.ReactNode; name: string; note: string; tone: "now" | "me" | "other" | "ghost" }) {
  return (
    <li className={cn("flex items-center gap-3 rounded-2xl border-2 p-3",
      tone === "me" ? "border-primary bg-secondary" : tone === "ghost" ? "border-dashed border-primary/40" : "border-transparent bg-card")}>
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-full text-base font-extrabold",
        tone === "now" ? "bg-primary text-primary-foreground" : tone === "me" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{badge}</span>
      <div className="min-w-0 flex-1"><p className="truncate font-bold">{name}</p><p className="truncate text-xs text-muted-foreground">{note}</p></div>
    </li>
  );
}

export default function QueueBoard({ line, rem, washing, progress, done }: { line: Line | null; rem: number; washing: boolean; progress: number; done: boolean }) {
  const cur = line?.current, queue = line?.queue ?? [];
  const inQueue = queue.some((q) => q.isMe);
  return (
    <>
      <section aria-live="polite" className="shrink-0 overflow-hidden rounded-3xl bg-primary p-4 text-primary-foreground">
        <div className="relative pb-3 pr-28">
          <div>
            <p className="text-sm">{washing ? "รอบนี้เหลืออีก" : done ? "ซักเสร็จแล้ว" : "สถานะ"}</p>
            <p className="text-4xl font-extrabold tabular-nums">{washing ? clock(rem) : done ? "รอเก็บผ้า" : "มีคนจองอยู่"}</p>
            <p className="flex h-5 items-center gap-1.5 text-sm">{washing && cur?.endsAt && <><Clock className="size-4" />เสร็จ {hhmm(cur.endsAt)} น.</>}</p>
          </div>
          {/* arms resting on the progress bar */}
          <Peek pose="rest" className="absolute -bottom-1 right-0 z-10 w-28" />
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-white transition-[width] duration-1000 ease-linear" style={{ width: `${progress}%` }} /></div>
      </section>

      <div className="min-h-0 flex-1">
        <h2 className="mb-2 text-sm font-bold text-muted-foreground">ลำดับการใช้เครื่อง</h2>
        <ol className="space-y-2">
          {cur && <Step tone="now" badge={done ? <Check className="size-5" /> : <UserRound className="size-5" />} name={cur.isMe ? "คุณ" : cur.name} note={done ? "กำลังรอเก็บผ้า" : "กำลังซัก"} />}
          {queue.map((q) => <Step key={q.position} tone={q.isMe ? "me" : "other"} badge={q.position} name={q.isMe ? "คุณ" : q.name}
            note={q.position > 1 ? `ต่อจากคิว ${q.position - 1}` : cur?.endsAt ? `เริ่มได้ประมาณ ${hhmm(cur.endsAt)} น.` : "เป็นคนต่อไป"} />)}
          {!inQueue && line && <Step tone="ghost" badge={queue.length + 1} name="ที่ของคุณ ถ้าเข้าคิวตอนนี้"
            note={queue.length ? `รอก่อน ${queue.length} คน` : cur?.endsAt ? `เริ่มได้ประมาณ ${hhmm(cur.endsAt)} น.` : "ได้ใช้เป็นคนต่อไป"} />}
        </ol>
      </div>
    </>
  );
}
