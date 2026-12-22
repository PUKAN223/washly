import { Check } from "lucide-react";
import { CardLogos, PromptPayLogo } from "@/components/PayLogos";

/** PromptPay is the only live method; card is shown but switched off until it is built. */
export default function PayMethods() {
  return (
    <div role="radiogroup" aria-label="ช่องทางชำระเงิน" className="space-y-2">
      <button type="button" role="radio" aria-checked className="flex h-16 w-full items-center gap-3 rounded-2xl border-2 border-primary bg-card px-4 text-left">
        <PromptPayLogo />
        <span className="flex-1 font-bold">พร้อมเพย์</span>
        <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-4" strokeWidth={3} /></span>
      </button>
      <button type="button" role="radio" aria-checked={false} disabled className="flex h-16 w-full items-center gap-3 rounded-2xl border-2 border-transparent bg-card px-4 text-left">
        <span className="opacity-40 grayscale"><CardLogos /></span>
        <span className="flex-1 font-bold text-muted-foreground">บัตร</span>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground">เร็วๆ นี้</span>
      </button>
    </div>
  );
}
