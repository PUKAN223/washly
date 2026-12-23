/** Soap bubbles rising once across the screen. Decoration only: never catches a tap. */
export default function Bubbles() {
  return (
    <div aria-hidden className="bubbles pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {Array.from({ length: 16 }, (_, i) => {
        const size = 14 + ((i * 17) % 30);
        return <span key={i} style={{ left: `${(i * 61) % 100}%`, width: size, height: size, animationDelay: `${(i % 7) * 0.16}s`, animationDuration: `${2 + (i % 4) * 0.35}s` }} />;
      })}
    </div>
  );
}
