/** The washer door and drum. Shared by the iPad simulator and the member app. Purely presentational. */
export type WmState = "IDLE" | "RESERVED" | "READY" | "WASHING" | "COMPLETED" | "ERROR" | "OFFLINE";

// garments: [path, colour, x, y, rotation]
const SHIRT = "M-30-22 -12-30 0-22 12-30 30-22 38-4 24 2 22-6 22 30 -22 30 -22-6 -24 2 -38-4Z";
const TOWEL = "M-30-14C-10-28 14-2 32-16 38-4 30 16 16 20-2 24-16 6-30 18-40 8-38-6-30-14Z";
const SOCK = "M-12-30 8-30 8 2 26 14C32 26 18 34 6 28L-12 14Z";
const CLOTHES = [
  [SHIRT, "#e8eef8", 262, 520, -20], [TOWEL, "#ff8f6b", 340, 522, 12], [SOCK, "#8b7cf6", 368, 472, -48],
  [TOWEL, "#38bdf8", 236, 482, 55], [SHIRT, "#facc15", 312, 500, 30], [SOCK, "#34d399", 300, 372, 140],
] as const;
const WAVE = "M-20 0 " + "q40 -18 80 0 t80 0 ".repeat(5) + "V220 H-20Z";

export default function Door({ state, className }: { state: WmState; className?: string }) {
  const washing = state === "WASHING", done = state === "COMPLETED", off = state === "OFFLINE";
  return (
    <svg viewBox="100 240 400 400" className={className} role="img" aria-label={`ประตูเครื่องซักผ้า: ${state}`}>
      <defs>
        <linearGradient id="chrome" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".25" stopColor="#9aa7ba" /><stop offset=".5" stopColor="#eef2f8" /><stop offset=".75" stopColor="#6f7d93" /><stop offset="1" stopColor="#d5dce8" /></linearGradient>
        <radialGradient id="steel" cx=".5" cy=".45" r=".6"><stop offset="0" stopColor="#64748b" /><stop offset=".7" stopColor="#334155" /><stop offset="1" stopColor="#0f172a" /></radialGradient>
        <radialGradient id="glass" cx=".35" cy=".28" r=".8"><stop offset="0" stopColor="#ffffff" stopOpacity=".28" /><stop offset=".35" stopColor="#bae6fd" stopOpacity=".06" /><stop offset="1" stopColor="#0c4a6e" stopOpacity=".35" /></radialGradient>
        <linearGradient id="water" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7dd3fc" stopOpacity=".75" /><stop offset="1" stopColor="#0369a1" stopOpacity=".85" /></linearGradient>
        <pattern id="holes" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="3" fill="#0b1220" opacity=".55" /><circle cx="16" cy="16" r="3" fill="#0b1220" opacity=".55" /></pattern>
        <clipPath id="drum"><circle cx="300" cy="440" r="142" /></clipPath>
      </defs>
      <g className={washing ? "wm-shake" : undefined}>
        <circle cx="300" cy="440" r="196" fill="url(#chrome)" />
        <circle cx="300" cy="440" r="172" fill="#1e293b" />
        <circle cx="300" cy="440" r="158" fill="#475569" />
        <circle cx="300" cy="440" r="142" fill="url(#steel)" />
        <g clipPath="url(#drum)">
          <g className={`wm-spin-origin ${washing ? "wm-tumble" : ""}`}>
            <circle cx="300" cy="440" r="142" fill="url(#holes)" />
            {[0, 120, 240].map((a) => <rect key={a} x="290" y="302" width="20" height="46" rx="9" fill="#94a3b8" opacity=".55" transform={`rotate(${a} 300 440)`} />)}
            {(washing || done) && CLOTHES.slice(0, washing ? 6 : 5).map(([d, c, x, y, r], i) =>
              <path key={i} d={d} fill={c} stroke="#0f172a" strokeOpacity=".25" strokeWidth="2" transform={`translate(${x} ${y}) rotate(${r})`} />)}
          </g>
          {washing && (
            <g className="wm-spin-origin wm-slosh">
              <g transform="translate(100 468)"><g className="wm-wave-slow"><path d={WAVE} fill="#0ea5e9" opacity=".35" /></g></g>
              <g transform="translate(130 482)"><g className="wm-wave"><path d={WAVE} fill="url(#water)" opacity=".7" /></g></g>
              {Array.from({ length: 16 }, (_, i) =>
                <circle key={i} className="wm-bubble" cx={188 + ((i * 53) % 224)} cy={552 - ((i * 29) % 40)} r={3 + (i % 4) * 2} fill="#f0f9ff" fillOpacity=".35" stroke="#fff" strokeOpacity=".8" style={{ animationDelay: `${(i * 0.37) % 2.4}s` }} />)}
              {Array.from({ length: 11 }, (_, i) => <circle key={`f${i}`} cx={175 + i * 25} cy={480 + (i % 3) * 5} r={9 + (i % 3) * 3} fill="#fff" opacity=".5" />)}
            </g>
          )}
        </g>
        {/* glass */}
        <circle cx="300" cy="440" r="142" fill="url(#glass)" />
        <path d="M196 392a112 112 0 0 1 92-70" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="14" strokeLinecap="round" />
        <path d="M398 500a112 112 0 0 1-44 44" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="8" strokeLinecap="round" />
        <rect x="462" y="398" width="30" height="86" rx="15" fill="url(#chrome)" stroke="#7c8aa1" />
        {off && <circle cx="300" cy="440" r="196" fill="#0f172a" opacity=".5" />}
      </g>
    </svg>
  );
}
