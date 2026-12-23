"use client";
import { useEffect, useState } from "react";
import { settlePending } from "@/lib/pendingPay";
import PromptPayDrawer from "@/components/PromptPayDrawer";
import PayMethods from "@/components/PayMethods";
import { ArrowDownLeft, ArrowUpRight, Lock, Undo2, Receipt, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import CountUp from "@/components/CountUp";
import { buzz } from "@/lib/feel";
import { api, newKey } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import Peek from "@/components/Peek";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, SectionTitle, Loading, Empty, ErrorAlert } from "@/components/app";
import { cn } from "@/lib/utils";

type Tx = { id: string; type: "TOPUP" | "HOLD" | "RELEASE" | "CAPTURE" | "REFUND"; amount: number; createdAt: string };
const META: Record<Tx["type"], { label: string; sign: 1 | -1 | 0; Icon: LucideIcon }> = {
  TOPUP: { label: "เติมเครดิต", sign: 1, Icon: ArrowDownLeft }, CAPTURE: { label: "ชำระค่าซัก", sign: -1, Icon: ArrowUpRight },
  REFUND: { label: "คืนเครดิต", sign: 1, Icon: Undo2 }, HOLD: { label: "กันวงเงิน", sign: 0, Icon: Lock }, RELEASE: { label: "ปล่อยวงเงิน", sign: 0, Icon: Undo2 },
};

export default function WalletPage() {
  const w = useApi<{ balance: number; held: number; available: number }>("/api/wallet");
  const txs = useApi<Tx[]>("/api/wallet/transactions");
  const [busy, setBusy] = useState(false);
  const config = useApi<{ promptpay: boolean }>("/api/payments/config");
  const [paying, setPaying] = useState<number | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const refresh = () => { w.reload(); txs.reload(); };
  // on opening the page, and after closing the QR sheet: collect payments made in the meantime
  useEffect(() => {
    if (paying !== null) return;
    const check = () => settlePending().then((paid) => { if (paid) { buzz(60); toast.success(`เติม ${paid} เครดิตแล้ว`); refresh(); } });
    check();
    window.addEventListener("focus", check);
    return () => window.removeEventListener("focus", check);
  }, [paying]);
  const topup = async (amount: number) => {
    if (config.data?.promptpay) { setPaying(amount); return; }
    if (busy) return; setBusy(true);
    try { await api("/api/wallet/topup/mock", { body: { amount }, idem: newKey() }); buzz(60); toast.success(`เติม ${amount} เครดิตแล้ว`); refresh(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-6">
      <PageHeader title="กระเป๋าเงิน" />
      <ErrorAlert msg={w.data ? null : w.error} />
      <Card className="relative overflow-hidden border-0 bg-primary text-primary-foreground"><CardContent>
        <Peek pose="coinpeek" className="absolute bottom-0 right-3 w-28" />
        <p className="text-sm font-semibold">เครดิต</p>
        {w.data ? <p className="text-5xl font-bold tabular-nums"><CountUp value={w.data.available} /></p> : <Skeleton className="mt-2 h-12 w-32 bg-white/30" />}
      </CardContent></Card>
      {config.data?.promptpay && <section><SectionTitle>ช่องทางชำระเงิน</SectionTitle><PayMethods /></section>}
      <section><SectionTitle>{config.data?.promptpay ? "เติมเครดิต" : "เติมเครดิต (ทดลอง)"}</SectionTitle>
        <div role="radiogroup" aria-label="ยอดเติม" className="grid grid-cols-4 gap-2">{[50, 100, 200, 500].map((a) => <Button key={a} role="radio" aria-checked={amount === a} variant="outline" className={cn("h-12 rounded-xl border-2 bg-card text-base font-bold tabular-nums", amount === a ? "border-primary bg-secondary text-primary" : "border-transparent")} onClick={() => setAmount(a)}>{a}</Button>)}</div>
        <Button size="lg" className="mt-3 h-14 w-full rounded-2xl text-lg" disabled={!amount || busy || !config.data} onClick={() => topup(amount!)}>{amount ? `ชำระ ฿${amount}` : "เลือกยอดเงิน"}</Button>
      </section>
      <PromptPayDrawer amount={paying} close={() => setPaying(null)} done={refresh} />
      <section><SectionTitle>รายการ</SectionTitle>
        {!txs.data ? <Loading /> : txs.data.length === 0 ? <Empty icon={Receipt} text="ยังไม่มีรายการ" /> : <Card className="py-2"><CardContent className="divide-y">{txs.data.map((t) => {
          const { label, sign, Icon } = META[t.type];
          return <div key={t.id} className="flex items-center gap-3 py-3">
            <span className="grid size-10 place-items-center rounded-full bg-secondary text-primary"><Icon className="size-4" /></span>
            <div className="flex-1"><p className="font-medium">{label}</p><p className="text-xs text-muted-foreground">{new Date(t.createdAt).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}</p></div>
            <p className={cn("font-semibold tabular-nums", sign > 0 ? "text-success" : sign < 0 ? "text-destructive" : "text-muted-foreground")}>{sign > 0 ? "+" : sign < 0 ? "−" : ""}{t.amount}</p>
          </div>; })}</CardContent></Card>}
      </section>
    </div>
  );
}
