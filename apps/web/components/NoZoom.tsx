"use client";
// iOS Safari ignores user-scalable=no; its pinch arrives as "gesture" events, so stop those.
import { useEffect } from "react";

export default function NoZoom() {
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", stop, { passive: false });
    return () => document.removeEventListener("gesturestart", stop);
  }, []);
  return null;
}
