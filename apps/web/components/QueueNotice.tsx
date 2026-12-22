"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRing } from "lucide-react";
import { useApi, type QueueT } from "@/lib/hooks";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/** Shown on every app page: polls my queue entries and announces when it is my turn. */
export default function QueueNotice() {
  const q = useApi<QueueT[]>("/api/queue", 4000);
  const turn = q.data?.find((e) => e.status === "NOTIFIED");
  const told = useRef<string>("");
  useEffect(() => {
    if (!turn || told.current === turn.machineId + turn.expiresAt) return;
    told.current = turn.machineId + turn.expiresAt;
    navigator.vibrate?.(200);
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try { new Notification("WASHLY", { body: `ถึงคิวคุณแล้ว เครื่อง ${turn.machineId} ว่าง` }); } catch { /* some mobile browsers only allow this from a service worker */ }
    }
  }, [turn]);
  const path = usePathname();
  // the machine list and that machine's own screen already say so
  if (!turn || path === "/wash" || path === `/wash/${turn.machineId}`) return null;
  const until = turn.expiresAt ? new Date(turn.expiresAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <Link href={`/wash/${turn.machineId}`} className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 mx-auto block max-w-md shadow-lg">
      <Alert className="border-success bg-emerald-50"><BellRing className="text-success" />
        <AlertTitle>ถึงคิวคุณแล้ว · {turn.machineId}</AlertTitle><AlertDescription>แตะเพื่อเลือกโปรแกรมก่อน {until} น.</AlertDescription></Alert>
    </Link>
  );
}
