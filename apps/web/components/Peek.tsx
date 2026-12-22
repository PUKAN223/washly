import { cn } from "@/lib/utils";

/** Edge poses (public/mascot, cut from assets/mascot-peek.png). Each is drawn to sit on one edge:
 *  `sink` is the part below (or right of) the straight cut line, pushed past the edge so the line
 *  meets it. The card clips it (overflow-hidden), or the hands overlap the edge. */
export const PEEKS = {
  peek: { w: 446, h: 371, sink: "0 7.8%" },
  side: { w: 323, h: 419, sink: "7.1% 0" },
  coinpeek: { w: 400, h: 387, sink: "0 0.3%" },
  point: { w: 430, h: 358, sink: "0 7.3%" },
  rest: { w: 380, h: 333, sink: "0 0%" },
  eyes: { w: 416, h: 283, sink: "0 9.2%" },
};

export default function Peek({ pose, className }: { pose: keyof typeof PEEKS; className?: string }) {
  const { w, h, sink } = PEEKS[pose];
  // width and height reserve the space, so the picture arriving never moves the layout
  // eslint-disable-next-line @next/next/no-img-element
  return <img aria-hidden src={`/mascot/${pose}.png`} alt="" width={w} height={h} style={{ translate: sink }} className={cn("pointer-events-none h-auto select-none", className)} />;
}
