"use client";
import Peek from "@/components/Peek";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CircleAlert, ArrowLeft, type LucideIcon } from "lucide-react";
import Link from "next/link";

const TONE: Record<string, string> = {
  IDLE: "bg-emerald-50 text-success", COMPLETED: "bg-emerald-50 text-success",
  WASHING: "bg-secondary text-secondary-foreground", RUNNING: "bg-secondary text-secondary-foreground",
  RESERVED: "bg-amber-50 text-warning", READY: "bg-amber-50 text-warning", CANCELLED: "bg-amber-50 text-warning",
  ERROR: "bg-red-50 text-destructive", FAILED: "bg-red-50 text-destructive",
  OFFLINE: "bg-slate-100 text-slate-600", PENDING: "bg-slate-100 text-slate-600",
};
export const StatusBadge = ({ tone, children }: { tone: string; children: React.ReactNode }) =>
  <Badge variant="outline" className={cn("border-transparent font-semibold", TONE[tone])}>{children}</Badge>;

export const PageHeader = ({ title, back }: { title: string; back?: string }) => (
  <header className="flex h-12 items-center gap-2">
    {back && <Link href={back} aria-label="กลับ" className="-ml-2 grid size-11 place-items-center"><ArrowLeft className="size-6" /></Link>}
    <h1 className="text-xl font-bold">{title}</h1>
  </header>
);
export const ErrorAlert = ({ msg }: { msg: string | null }) =>
  msg ? <Alert variant="destructive"><CircleAlert /><AlertDescription>{msg}</AlertDescription></Alert> : null;
export const Loading = ({ rows = 3 }: { rows?: number }) =>
  <div className="space-y-3" aria-busy="true" aria-label="กำลังโหลด">{Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>;
export const Empty = ({ icon: Icon, text, mascot = true }: { icon?: React.ElementType; text: string; mascot?: boolean }) => mascot ? (
  <div className="flex h-56 flex-col items-center justify-between overflow-hidden rounded-2xl border bg-card pt-8 text-sm text-muted-foreground">
    {text}<Peek pose="eyes" className="w-44" />
  </div>
) : (
  <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted-foreground">{Icon && <Icon className="size-8 text-primary/50" />}{text}</div>
);

export const SectionTitle = ({ children }: { children: React.ReactNode }) => <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{children}</h2>;
