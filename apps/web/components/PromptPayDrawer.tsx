"use client";
import { useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { api, newKey } from "@/lib/api";
import { addPending, dropPending } from "@/lib/pendingPay";
import Mascot from "@/components/Mascot";
import { PromptPayLogo } from "@/components/PayLogos";
import { ErrorAlert } from "@/components/app";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

type Payment = { id: string; status: string; qr: string | null; instructionsUrl: string | null };

/** Shows the PromptPay QR for `amount` and watches it until the server confirms the money arrived. */
export default function PromptPayDrawer({ amount, close, done }: { amount: number | null; close: () => void; done: () => void }) {
  const [pay, setPay] = useState<Payment | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const after = useRef(done);
  after.current = done;
  const key = useRef<{ amount: number; key: string } | null>(null);

  useEffect(() => {
    if (amount === null) { key.current = null; return; }
    let dead = false, timer: ReturnType<typeof setTimeout>;
    setPay(null); setErr(null);
    if (key.current?.amount !== amount) key.current = { amount, key: newKey() }; // one intent per opening
    const watch = (id: string) => {
      timer = setTimeout(async () => {
        try {
          const p = await api<Payment>(`/api/payments/${id}`);
          if (dead) return;
          setPay((old) => ({ ...p, qr: p.qr ?? old?.qr ?? null }));
          if (p.status === "succeeded") { dropPending(id); after.current(); return; }
          if (p.status === "canceled") return;
        } catch { /* keep trying while the sheet is open */ }
        if (!dead) watch(id);
      }, 2500);
    };
    api<Payment>("/api/payments/promptpay", { body: { amount }, idem: key.current.key })
      .then((p) => { if (dead) return; setPay(p); addPending(p.id); watch(p.id); })
      .catch((e) => { if (!dead) setErr(e.message); });
    return () => { dead = true; clearTimeout(timer); };
  }, [amount]);

  const paid = pay?.status === "succeeded";
  return (
    <Drawer open={amount !== null} onOpenChange={(v) => !v && close()}>
      <DrawerContent>
        <div className="mx-auto w-full max-w-md">
          <DrawerHeader>
            <div className="flex justify-center"><PromptPayLogo /></div>
            <DrawerTitle>{paid ? "เติมเครดิตสำเร็จ" : "สแกนจ่ายด้วย PromptPay"}</DrawerTitle>
            <DrawerDescription>{amount} บาท = {amount} เครดิต</DrawerDescription>
          </DrawerHeader>
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-4">
            {err ? <ErrorAlert msg={err} />
              : paid ? <Mascot pose="cheer" className="size-44" />
              : pay?.qr ? <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pay.qr} alt="PromptPay QR code" className="size-56 rounded-2xl border bg-white p-2" />
                  <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />รอการชำระเงิน</p>
                  {pay.instructionsUrl && <a href={pay.instructionsUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm font-bold text-primary"><ExternalLink className="size-4" />หน้าชำระเงินทดสอบ</a>}
                </>
              : <Loader2 className="size-8 animate-spin text-primary" />}
          </div>
          <DrawerFooter><Button size="lg" variant={paid ? "default" : "ghost"} className="h-12" onClick={close}>{paid ? "เสร็จสิ้น" : "ปิด"}</Button></DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
