"use client";
import { useState } from "react";
import { WasherArt } from "@/components/art";
import { cn } from "@/lib/utils";

export type Pose = "hello" | "washing" | "done" | "waiting" | "sleep" | "sad" | "coin" | "cheer";

/** Mascot artwork lives in public/mascot/<pose>.png. A flat washer stands in only if the file cannot load:
 *  showing it while loading made every visit flash washer, then mascot.
 *  The box has a fixed size from `className`, so loading the picture never moves the layout. */
export default function Mascot({ pose, className }: { pose: Pose; className?: string }) {
  const [failed, setFailed] = useState<Pose | null>(null);
  const [poked, setPoked] = useState(false); // tap it and it wiggles
  return (
    <span aria-hidden onClick={() => setPoked(true)} onAnimationEnd={() => setPoked(false)} className={cn("relative block shrink-0", poked && "wiggle", className)}>
      {failed === pose ? <WasherArt className="size-full" />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={`/mascot/${pose}.png`} alt="" onError={() => setFailed(pose)} className="absolute inset-0 size-full object-contain" />}
    </span>
  );
}
