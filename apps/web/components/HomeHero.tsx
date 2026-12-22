import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { type Pose } from "@/components/Mascot";
import Peek from "@/components/Peek";

/** The top row of home: what is going on right now, one tap to act on it. Fixed height.
 *  The mascot is half inside the card: its lower half is cut off by the bottom edge. */
export default function HomeHero({ pose, title, action, href }: { pose: Pose; title: string; action: string; href: string }) {
  return (
    <Link href={href} className="relative flex h-24 items-center overflow-hidden rounded-2xl border bg-card pl-5 pr-36 transition active:scale-[.98]">
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-bold">{title}</p>
        <p className="flex items-center text-sm font-bold text-primary">{action}<ChevronRight className="size-4" /></p>
      </div>
      <Peek pose={pose === "waiting" ? "rest" : "peek"} className="absolute bottom-0 right-3 w-28" />
    </Link>
  );
}
