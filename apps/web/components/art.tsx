/** Flat illustrations used on the home tiles. */
export function WasherArt({ className, tone = "#1677ff" }: { className?: string; tone?: string }) {
  return (
    <svg viewBox="0 0 120 140" className={className} aria-hidden>
      <rect x="14" y="128" width="16" height="8" rx="2" fill="#475569" /><rect x="90" y="128" width="16" height="8" rx="2" fill="#475569" />
      <rect x="8" y="6" width="104" height="124" rx="12" fill="#fff" stroke="#d5dbe5" strokeWidth="2" />
      <path d="M8 36h104" stroke="#d5dbe5" strokeWidth="2" /><rect x="20" y="15" width="34" height="12" rx="4" fill="#0f172a" />
      <circle cx="94" cy="21" r="8" fill={tone} /><circle cx="60" cy="83" r="35" fill="#dbe3ef" /><circle cx="60" cy="83" r="27" fill="#1e293b" />
      <path d="M34 88c10-8 18 8 28 0s16-3 24 0a27 27 0 0 1-52 0Z" fill={tone} />
      <path d="M43 72a21 21 0 0 1 17-10" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
