import { Coins } from "lucide-react";
import type { BookingT } from "@/lib/hooks";
import { PROGRAM_TH } from "@/lib/labels";
import { PROGRAM_ICON } from "@/lib/icons";
import { StatusBadge } from "@/components/app";

const SHORT: Record<string, string> = { PENDING: "รอ", RUNNING: "กำลังซัก", COMPLETED: "เสร็จ", CANCELLED: "ยกเลิก", FAILED: "ไม่สำเร็จ" };

export default function BookingList({ items }: { items: BookingT[] }) {
  return (
    <div className="divide-y rounded-2xl border bg-card px-4">{items.map((b) => {
      const Icon = PROGRAM_ICON[b.programKey] ?? PROGRAM_ICON.normal;
      return (
        <div key={b.id} className="flex items-center justify-between gap-3 py-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Icon className="size-5" /></span>
          <div className="flex-1"><p className="font-bold">{PROGRAM_TH[b.programKey] ?? b.programKey} · {b.machineId}</p><p className="text-xs text-muted-foreground">{new Date(b.createdAt).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}</p></div>
          <div className="space-y-1 text-right"><p className="flex items-center justify-end gap-1 font-bold tabular-nums"><Coins className="size-3.5 text-amber-500" />{b.price}</p><StatusBadge tone={b.status}>{SHORT[b.status]}</StatusBadge></div>
        </div>
      );
    })}</div>
  );
}
