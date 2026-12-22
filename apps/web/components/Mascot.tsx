"use client";
import { useEffect, useRef, useState } from "react";
import { WasherArt } from "@/components/art";
import { cn } from "@/lib/utils";

export type Pose = "hello" | "washing" | "done" | "waiting" | "sleep" | "sad" | "coin" | "cheer";

/** Mascot artwork lives in public/mascot/<pose>.png. Until a file exists a flat washer stands in.
 *  The box has a fixed size from `className`, so loading the picture never moves the layout. */
export default function Mascot({ pose, className }: { pose: Pose; className?: string }) {
  const img = useRef<HTMLImageElement>(null);
  const [ok, setOk] = useState<string | null>(null);
  // the picture can finish loading before React attaches onLoad
  useEffect(() => { if (img.current?.complete && img.current.naturalWidth) setOk(pose); }, [pose]);
  return (
    <span aria-hidden className={cn("relative block shrink-0", className)}>
      {ok !== pose && <WasherArt className="size-full" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} key={pose} src={`/mascot/${pose}.png`} alt="" onLoad={() => setOk(pose)} className={cn("absolute inset-0 size-full object-contain", ok !== pose && "opacity-0")} />
    </span>
  );
}
