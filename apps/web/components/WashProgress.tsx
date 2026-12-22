// My laundry in the machine: the drum inside a progress ring, the time left, and what happens next.
import { Check, Coins, PackageCheck, Users, type LucideIcon } from "lucide-react";
import { clock, hhmm, type Line } from "@/lib/hooks";
import Door, { type WmState } from "@/components/washer/Door";
import { cn } from "@/lib/utils";

const RING = 2 * Math.PI * 47;

/** The drum inside its progress ring, shared by every state of the machine screen. */
export function DrumRing({ state, pct, done = false }: { state: WmState; pct: number; done?: boolean }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[min(19rem,var(--drum,40dvh))]">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" role="progressbar" aria-label="ความคืบหน้าการซัก" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <circle cx="50" cy="50" r="47" fill="none" strokeWidth="4" className="stroke-secondary" />
        <circle cx="50" cy="50" r="47" fill="none" strokeWidth="4" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - pct / 100)}
          className={cn("transition-[stroke-dashoffset] duration-1000 ease-linear", done ? "stroke-success" : "stroke-primary", !pct && "opacity-0")} />
      </svg>
      <Door state={state} className="absolute inset-0 m-auto size-[84%]" />
    </div>
  );
}

/** choose → washing → collect. `step` is -1 when none of them applies. */
export function Steps({ step, done = false }: { step: number; done?: boolean }) {
  return (
    <ol className="grid grid-cols-3 gap-1.5">
      {["เลือกโปรแกรม", "กำลังซัก", "รับผ้า"].map((label, i) => (
        <li key={label} aria-current={i === step ? "step" : undefined} className="space-y-1.5 text-center">
          <span className={cn("block h-1.5 rounded-full", i <= step ? (done ? "bg-success" : "bg-primary") : "bg-secondary")} />
          <span className={cn("flex items-center justify-center gap-1 text-xs font-bold", i === step ? "text-foreground" : "text-muted-foreground")}>
            {i < step && <Check className="size-3" />}{i === 2 && done && <PackageCheck className="size-3" />}{label}</span>
        </li>
      ))}
    </ol>
  );
}

type Props = {
  state: WmState; rem: number; progress: number; done: boolean; line: Line | null;
  program: { name: string; Icon: LucideIcon; price: number };
};

export default function WashProgress({ state, rem, progress, done, line, program }: Props) {
  const washing = state === "WASHING", waiting = line?.queue.length ?? 0;
  const pct = done ? 100 : progress;
  const step = done ? 2 : 1;
  return (
    <div className="flex flex-1 flex-col justify-center gap-5">
      <DrumRing state={state} pct={pct} done={done} />

      <div aria-live="polite" className="text-center">
        <p className={cn("text-5xl font-extrabold tabular-nums tracking-tight", done && "text-success")}>{done ? "เสร็จแล้ว" : washing ? clock(rem) : "กำลังเริ่ม"}</p>
        <p className="mt-1 h-5 text-sm text-muted-foreground">{done ? "นำผ้าออกจากเครื่องได้เลย" : washing && line?.current?.endsAt ? `เสร็จประมาณ ${hhmm(line.current.endsAt)} น. · ${pct}%` : "รอเครื่องตอบรับ"}</p>
      </div>

      <Steps step={step} done={done} />

      <div className="grid grid-cols-3 divide-x rounded-2xl border bg-card py-3 text-center">
        {([[program.Icon, program.name, "โปรแกรม"], [Coins, program.price, "เครดิต"], [Users, waiting ? `${waiting} คน` : "ไม่มี", "คิวรอต่อ"]] as const).map(([Icon, value, label]) => (
          <div key={label} className="space-y-0.5 px-1">
            <p className={cn("flex items-center justify-center gap-1.5 text-sm font-bold", label === "คิวรอต่อ" && waiting && "text-warning")}><Icon className="size-4 shrink-0 text-primary" />{value}</p>
            <p className="text-[11px] text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
