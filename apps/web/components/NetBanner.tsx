"use client";
// Says when the phone loses the network, and briefly when it is back. Floats: moves no layout.
import { useEffect, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

export default function NetBanner() {
  const [state, setState] = useState<"offline" | "back" | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const off = () => { clearTimeout(t); setState("offline"); };
    const on = () => { setState("back"); t = setTimeout(() => setState(null), 2500); };
    if (!navigator.onLine) off();
    addEventListener("offline", off); addEventListener("online", on);
    return () => { clearTimeout(t); removeEventListener("offline", off); removeEventListener("online", on); };
  }, []);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-[70] flex justify-center">
      {state && <p className={cn("flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white shadow-lg animate-in fade-in slide-in-from-top-4", state === "offline" ? "bg-slate-800" : "bg-success")}>
        {state === "offline" ? <><WifiOff className="size-4" />ไม่มีอินเทอร์เน็ต</> : <><Wifi className="size-4" />กลับมาออนไลน์แล้ว</>}
      </p>}
    </div>
  );
}
