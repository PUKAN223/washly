import Link from "next/link";
import { Users } from "lucide-react";
import { stateOf, STATE_TH, type MachineInfo } from "@/lib/hooks";
import { STATE_ICON } from "@/lib/icons";
import { WasherArt } from "@/components/art";
import { cn } from "@/lib/utils";

const TONE: Record<string, string> = { IDLE: "text-success", ERROR: "text-destructive", OFFLINE: "text-muted-foreground" };

/** One washer on the home grid. `mine` = the member has a wash in it. */
export default function MachineTile({ machine, mine, wide }: { machine: MachineInfo; mine: boolean; wide: boolean }) {
  const state = stateOf(machine);
  const Icon = STATE_ICON[state] ?? STATE_ICON.OFFLINE;
  const left = state === "WASHING" ? Math.max(1, Math.ceil(machine.live!.remaining_time / 60)) : null;
  const label = machine.outOfOrder ? "เครื่องเสีย" : mine && state === "COMPLETED" ? "เก็บผ้า" : STATE_TH[state];
  return (
    <Link href={`/wash/${machine.id}`} aria-label={`${machine.id} ${label}${mine ? " ของคุณ" : ""}`}
      className={cn("relative flex rounded-2xl border-2 bg-card p-4 transition active:scale-[.98]", wide ? "col-span-2 items-center gap-4" : "flex-col items-center gap-2", mine ? "border-primary bg-secondary" : "border-transparent", (state === "OFFLINE" || machine.outOfOrder) && "opacity-60")}>
      {mine && <span className="absolute right-3 top-3 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">ของคุณ</span>}
      <WasherArt className={wide ? "h-32" : "h-24"} tone={state === "OFFLINE" || machine.outOfOrder ? "#94a3b8" : "#1677ff"} />
      <div className={cn("flex flex-col gap-1", !wide && "items-center")}>
        <p className={cn("font-bold", wide && "text-xl")}>{machine.id}</p>
        <p className={cn("flex items-center gap-1.5 text-sm font-bold", TONE[state] ?? "text-primary")}>
          <Icon className={cn("size-4", state === "WASHING" && "animate-spin [animation-duration:3s]")} />{left ? `${left} นาที` : label}
        </p>
        {machine.queueLength > 0 && <p className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="size-3.5" />{machine.queueLength}</p>}
      </div>
    </Link>
  );
}
