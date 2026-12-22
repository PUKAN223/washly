"use client";
import { use, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSimulator } from "@/lib/useSimulator";
import { fmt } from "@/lib/useMachine";
import Door, { type WmState } from "@/components/washer/Door";
import { Check, Lock, Power, TriangleAlert } from "lucide-react";
import { PROGRAM_ICON, STATE_ICON } from "@/lib/icons";
import { useApi, hhmm, type Line } from "@/lib/hooks";
import { Users } from "lucide-react";
import { PROGRAM_TH as PROG } from "@/lib/labels";

type V = { label: string; sub: string; color: string };
const VIEW: Record<string, V> = {
  IDLE:      { label: "พร้อมใช้งาน",       sub: "เปิดแอป WASHLY เพื่อเริ่มซัก", color: "#55B5FF" },
  RESERVED:  { label: "เครื่องถูกจองแล้ว", sub: "รอผู้ใช้เริ่มการซัก",             color: "#F5A623" },
  READY:     { label: "รอเริ่มทำงาน",       sub: "ชำระเงินแล้ว กำลังเริ่ม",         color: "#F5A623" },
  WASHING:   { label: "กำลังซัก",           sub: "",                                color: "#3D8BFF" },
  COMPLETED: { label: "ซักเสร็จแล้ว",       sub: "กรุณานำผ้าออกจากเครื่อง",         color: "#2EB872" },
  ERROR:     { label: "เครื่องขัดข้อง",     sub: "กรุณาแจ้งเจ้าหน้าที่",           color: "#E5484D" },
  OFFLINE:   { label: "การเชื่อมต่อขาด",    sub: "กำลังพยายามเชื่อมต่อใหม่…",       color: "#8A94A6" },
};
const STALE_MS = 45_000; // device publishes every 5s while washing; silence this long => don't trust the display

function chime() {
  try {
    const ac = new (window.AudioContext || (window as any).webkitAudioContext)();
    [880, 1175, 1568].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      const t = ac.currentTime + i * 0.25; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.start(t); o.stop(t + 0.55); });
  } catch { /* audio not allowed yet */ }
}

export default function Simulator({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qs = useSearchParams();
  const [token, setToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [now, setNow] = useState(Date.now());
  const [sound, setSound] = useState(false);

  // Pairing: token comes from the link once, is stored on the device, and is removed from the address bar.
  useEffect(() => {
    const t = qs.get("token");
    if (t) { localStorage.setItem(`washly_sim_${id}`, t); setToken(t); }
    else setToken(localStorage.getItem(`washly_sim_${id}`));
  }, [id, qs]);

  const { m, link, rem, lastMsg } = useSimulator(id, token);
  const line = useApi<Line>(token ? `/api/simulator/${id}/line?token=${encodeURIComponent(token)}` : null, 3000);

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { // keep the iPad awake
    let lock: any; const get = () => (navigator as any).wakeLock?.request("screen").then((l: any) => (lock = l)).catch(() => {});
    get(); const v = () => document.visibilityState === "visible" && get(); document.addEventListener("visibilitychange", v);
    return () => { document.removeEventListener("visibilitychange", v); lock?.release?.(); };
  }, []);

  const stale = m?.state === "WASHING" && lastMsg > 0 && now - lastMsg > STALE_MS;
  const state = link === "unauthorized" ? "UNPAIRED" : !m || link !== "live" || !m.connected || stale ? "OFFLINE" : m.state;
  const v = VIEW[state] ?? VIEW.OFFLINE;
  const washing = state === "WASHING";
  const progress = state === "COMPLETED" ? 100 : washing && m!.duration ? Math.max(0, Math.min(100, 100 * (1 - rem / m!.duration))) : 0;

  const prev = useRef(state);
  useEffect(() => { if (prev.current !== "COMPLETED" && state === "COMPLETED" && sound) chime(); prev.current = state; }, [state, sound]);

  if (!token || state === "UNPAIRED") return (
    <div className="sim grid place-items-center bg-[#0B1B33] text-white" style={{ cursor: "auto" }}>
      <form className="w-[420px] space-y-5 text-center" onSubmit={(e) => { e.preventDefault(); localStorage.setItem(`washly_sim_${id}`, code.trim()); location.replace(`${location.pathname}?token=${encodeURIComponent(code.trim())}`); }}>
        <div className="text-5xl font-extrabold tracking-[.4em]">WASHLY</div>
        <p className="text-white/70">{state === "UNPAIRED" ? "รหัสจับคู่ไม่ถูกต้องหรือหมดอายุ" : `จับคู่หน้าจอกับเครื่อง ${id}`}</p>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="รหัสจับคู่" autoCapitalize="off" autoCorrect="off"
          className="h-14 w-full rounded-2xl bg-white/10 px-5 text-center text-xl outline-none ring-1 ring-white/20 focus:ring-[#55B5FF]" />
        <button className="h-14 w-full rounded-2xl bg-[#1677FF] text-lg font-bold">จับคู่</button>
        <p className="text-xs text-white/40">ผู้ดูแลระบบขอรหัสได้จากลิงก์ simulator ของเครื่อง</p>
      </form>
    </div>
  );

  const connected = link === "live" && !!m?.connected && !stale;
  const programName = m?.program ? PROG[m.program] ?? m.program : "";
  const lcd = washing ? fmt(rem) : state === "COMPLETED" ? "End" : state === "ERROR" ? "Err" : state === "OFFLINE" ? "- - -" : "--:--";
  const lamps = [
    { label: "เปิดเครื่อง", Icon: Power, on: state !== "OFFLINE", color: "#22c55e" },
    { label: "ล็อกประตู", Icon: Lock, on: washing, color: "#f59e0b" },
    { label: "เสร็จแล้ว", Icon: Check, on: state === "COMPLETED", color: "#22c55e", blink: true },
    { label: "ขัดข้อง", Icon: TriangleAlert, on: state === "ERROR" || state === "OFFLINE", color: "#ef4444", blink: true },
  ];
  // A tap enables the chime and (where Safari allows it) hides the browser bars.
  const tap = () => {
    setSound(true);
    const el: any = document.documentElement, doc: any = document;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement && !matchMedia("(display-mode: standalone)").matches) {
      try { (el.requestFullscreen ?? el.webkitRequestFullscreen)?.call(el)?.catch?.(() => {}); } catch { /* not supported */ }
    }
  };
  const programs = Object.entries(PROG);
  const chosen = state === "OFFLINE" ? -1 : programs.findIndex(([k]) => k === m?.program);
  const waiting = line.data?.queue ?? [];
  const finish = washing && line.data?.current?.endsAt ? `${line.data.current.name} · เสร็จ ${hhmm(line.data.current.endsAt)} น.` : "\u00a0";
  const StateIcon = STATE_ICON[state] ?? STATE_ICON.OFFLINE;
  return (
    // Laid out like the front of a front-loader: control fascia across the top, door in the middle, kick plate.
    <div className="sim flex flex-col bg-[linear-gradient(90deg,#c5ceda,#f4f6fa_5%,#ffffff_50%,#eef1f6_95%,#bcc6d4)] text-slate-800" onClick={tap}>
      <header className="flex shrink-0 items-center justify-between gap-[2vmin] border-b-[.7vmin] border-slate-300 bg-gradient-to-b from-[#f7f9fc] to-[#dde3ec] px-[3vmin] py-[2vmin] shadow-[0_.8vmin_2vmin_#64748b33]">
        {/* display */}
        <div aria-live="polite" className="flex h-[26vmin] w-[44vmin] min-w-0 flex-col overflow-hidden justify-center rounded-[2vmin] border-[.6vmin] border-slate-400 bg-[#06121f] px-[2.2vmin] py-[1.5vmin] shadow-inner landscape:w-[56vmin]">
          <p className="flex items-center gap-[.8vmin] text-[1.5vmin] text-teal-100/50"><i className={`size-[1.1vmin] rounded-full ${connected ? "bg-emerald-400" : "wm-blink bg-red-500"}`} />{connected ? id : "ออฟไลน์"}</p>
          {washing ? <>
          <div className="flex items-center justify-between gap-[2vmin]">
            <p className={`font-mono text-[7vmin] font-bold leading-none tabular-nums text-teal-300`}>{lcd}</p>
            <div className="min-w-0 text-right">
              <p className="flex items-center justify-end gap-[.8vmin] text-[2.2vmin] font-bold" style={{ color: v.color }}><StateIcon aria-hidden className="size-[2.8vmin] shrink-0" />{v.label}</p>
              <p className="text-[1.9vmin] text-teal-100/60">{washing ? `${programName} · ${Math.round(progress)}%` : "\u00a0"}</p>
            </div>
          </div>
          <div className="my-[1.2vmin] h-[.9vmin] overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
            <div className="h-full rounded-full transition-[width] duration-1000 ease-linear" style={{ width: `${progress}%`, background: v.color }} />
          </div>
          <p className="truncate text-[1.9vmin] tabular-nums text-teal-100">{finish}</p>
          <p className="flex items-center gap-[.8vmin] truncate text-[1.8vmin] text-teal-100/60"><Users aria-label="คิว" className="size-[2vmin] shrink-0" />{waiting.length ? waiting.slice(0, 3).map((q) => `${q.position}. ${q.name}`).join("   ") + (waiting.length > 3 ? ` +${waiting.length - 3}` : "") : "ไม่มีคิว"}</p>
          </> : (
            <div className="flex flex-1 flex-col items-center justify-center gap-[.8vmin] text-center">
              <p className="flex items-center gap-[1.2vmin] whitespace-nowrap text-[3.4vmin] font-extrabold leading-tight" style={{ color: v.color }}><StateIcon aria-hidden className="size-[3.4vmin] shrink-0" />{v.label}</p>
              <p className="text-[2vmin] text-teal-100/70">{v.sub}</p>
              {waiting.length > 0 && <p className="flex items-center gap-[.8vmin] text-[1.8vmin] text-teal-100/60"><Users aria-label="คิว" className="size-[2vmin]" />คิว {waiting.length} คน</p>}
            </div>
          )}
        </div>

        <div className="flex items-center gap-[4vmin]">
        {/* indicator lamps */}
        <div className="flex w-[13vmin] shrink-0 flex-col justify-center gap-[1.6vmin]">
          {lamps.map((l) => (
            <div key={l.label} className="flex items-center gap-[1vmin] text-[1.5vmin] text-slate-500">
              <l.Icon aria-hidden className={`size-[2.8vmin] shrink-0 ${l.on && l.blink ? "wm-blink" : ""}`} style={{ color: l.on ? l.color : "#b6bfcd", filter: l.on ? `drop-shadow(0 0 .8vmin ${l.color})` : undefined }} />{l.label}
            </div>
          ))}
        </div>
        {/* programme dial: turns to whatever the machine reports */}
        <div className="relative h-[24vmin] w-[34vmin] shrink-0 self-center">
          {programs.map(([k, name], i) => {
            const rad = ([-108, -38, 38, 108][i] * Math.PI) / 180, Icon = PROGRAM_ICON[k], on = i === chosen;
            return (
              <div key={k} className={`absolute flex w-[10vmin] -translate-x-1/2 -translate-y-1/2 flex-col items-center text-[1.5vmin] ${on ? "font-bold text-[#1677ff]" : "text-slate-400"}`}
                style={{ left: `calc(50% + ${(13 * Math.sin(rad)).toFixed(2)}vmin)`, top: `calc(62% - ${(12 * Math.cos(rad)).toFixed(2)}vmin)` }}>
                <Icon aria-hidden className="size-[2.8vmin]" />{name}
              </div>
            );
          })}
          <div aria-hidden className="absolute left-1/2 top-[62%] size-[14vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[conic-gradient(#94a3b8,#f8fafc,#94a3b8,#f1f5f9,#94a3b8)] p-[1vmin] shadow-[0_1vmin_2vmin_#47556955]">
            <div className="relative size-full rounded-full bg-gradient-to-b from-white to-slate-200 transition-transform duration-700 ease-out" style={{ transform: `rotate(${chosen < 0 ? 0 : [-108, -38, 38, 108][chosen]}deg)` }}>
              <i className="absolute left-1/2 top-[.8vmin] h-[3.6vmin] w-[1.1vmin] -translate-x-1/2 rounded-full bg-[#1677ff]" />
            </div>
          </div>
        </div>

        </div>
      </header>

      <main className="relative min-h-0 flex-1">
        <Door state={state as WmState} className="absolute inset-0 m-auto size-[96%] drop-shadow-2xl" />
      </main>

      <footer aria-hidden className="relative shrink-0">
        <div className="flex h-[6vmin] items-center justify-end border-t-2 border-slate-300 bg-gradient-to-b from-slate-100 to-slate-200 px-[6vmin]">
          <span className="h-[3.4vmin] w-[11vmin] rounded-[.8vmin] border border-slate-300 bg-slate-50 shadow-inner" />
        </div>
        <div className="flex h-[1.8vmin] justify-between bg-slate-300 px-[4vmin]"><i className="w-[9vmin] rounded-b-[1vmin] bg-slate-600" /><i className="w-[9vmin] rounded-b-[1vmin] bg-slate-600" /></div>
      </footer>
    </div>
  );
}
