"use client";
// Opening screen of the member app. It stays until the things the first screen needs are in:
// font, mascot pictures, the saved session and the home data (cached in the store, so no skeletons).
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { apiSlice, store, useAppSelector } from "@/lib/store";
import Mascot, { type Pose } from "@/components/Mascot";
import { PEEKS } from "@/components/Peek";
import { cn } from "@/lib/utils";

const POSES: Pose[] = ["hello", "washing", "done", "waiting", "sleep", "sad", "coin", "cheer"];
const DATA = ["/api/machines", "/api/programs", "/api/wallet", "/api/bookings", "/api/queue", "/api/me/stats"];
const MIN_MS = 1200, MAX_MS = 6000; // long enough to read, never a trap on a bad network

const picture = (src: string) => new Promise<void>((done) => { const i = new Image(); i.onload = i.onerror = () => done(); i.src = src; });

function Screen() {
  const { user, ready } = useAppSelector((s) => s.auth);
  const [files, setFiles] = useState(0);
  const [data, setData] = useState(false);
  const [min, setMin] = useState(false);
  const [max, setMax] = useState(false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const a = setTimeout(() => setMin(true), MIN_MS), b = setTimeout(() => setMax(true), MAX_MS);
    const step = () => setFiles((n) => n + 1);
    document.fonts.ready.then(step);
    Promise.all([...POSES, ...Object.keys(PEEKS)].map((p) => picture(`/mascot/${p}.png`))).then(step);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!ready) return;
    if (!userId) { setData(true); return; }
    const requests = DATA.map((path) => store.dispatch(apiSlice.endpoints.get.initiate(path)));
    Promise.allSettled(requests).then(() => { setData(true); requests.forEach((r) => r.unsubscribe()); });
  }, [ready, userId]);

  const loaded = files + Number(ready) + Number(data); // out of 4
  const leaving = max || (min && loaded >= 4);
  if (gone) return null;
  return (
    <div role="status" aria-label="กำลังเปิดแอป" onTransitionEnd={() => leaving && setGone(true)}
      className={cn("fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-background transition-opacity duration-300", leaving && "pointer-events-none opacity-0")}>
      <Mascot pose="hello" className="size-40" />
      <p className="text-3xl font-extrabold tracking-tight text-primary">WASHLY</p>
      <div className="h-1.5 w-40 overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max(8, (loaded / 4) * 100)}%` }} />
      </div>
    </div>
  );
}

/** Not on the iPad simulator, which is a washing machine rather than the app. */
export default function Splash() {
  return usePathname().startsWith("/simulator") ? null : <Screen />;
}
