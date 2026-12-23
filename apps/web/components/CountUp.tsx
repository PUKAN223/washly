"use client";
import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "@/lib/feel";

/** A number that runs to its new value instead of jumping. */
export default function CountUp({ value }: { value: number | null | undefined }) {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  useEffect(() => {
    const from = at.current;
    if (value == null || from == null || from === value || reducedMotion()) { at.current = value; setShown(value); return; }
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / 600));
      const v = Math.round(from + (value - from) * (1 - (1 - k) ** 3));
      at.current = v; setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown ?? "–"}</>;
}
