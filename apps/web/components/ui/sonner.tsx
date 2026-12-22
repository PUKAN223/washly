"use client";
import { Check, Info, Loader2, TriangleAlert, X } from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const dot = (bg: string, icon: React.ReactNode) => <span className={`grid size-9 place-items-center rounded-full text-white ${bg}`}>{icon}</span>;

/** A floating pill from the top of the screen, like a native notification. */
export const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="light"
    position="top-center"
    duration={2600}
    offset="calc(env(safe-area-inset-top) + 12px)"
    mobileOffset="calc(env(safe-area-inset-top) + 12px)"
    icons={{
      success: dot("bg-[#16a34a]", <Check className="size-5" strokeWidth={3} />),
      error: dot("bg-[#e5484d]", <X className="size-5" strokeWidth={3} />),
      warning: dot("bg-[#f59e0b]", <TriangleAlert className="size-5" />),
      info: dot("bg-primary", <Info className="size-5" />),
      loading: dot("bg-primary", <Loader2 className="size-5 animate-spin" />),
    }}
    toastOptions={{
      unstyled: true,
      classNames: {
        toast: "flex w-[min(22rem,calc(100vw-2rem))] items-center gap-3 rounded-full border border-border bg-white/95 py-2.5 pl-2.5 pr-5 font-sans shadow-[0_10px_30px_-8px_#172b4d40] backdrop-blur-lg",
        icon: "!m-0 !size-9 shrink-0",
        title: "text-sm font-bold text-foreground",
        description: "text-xs text-muted-foreground",
      },
    }}
    {...props}
  />
);
