import { Star } from "lucide-react";
import type { Stats } from "@/lib/hooks";
import { Progress } from "@/components/ui/progress";
import CountUp from "@/components/CountUp";

/** Level and XP. Keeps its height while loading so nothing below it moves. */
export default function LevelBar({ stats }: { stats: Stats | null }) {
  const pct = stats ? Math.round((100 * (stats.xp - stats.levelXp)) / (stats.nextXp - stats.levelXp)) : 0;
  return (
    <div className="space-y-2">
      <div className="flex h-6 items-center justify-between text-sm">
        <p className="flex items-center gap-1.5 font-bold"><Star className="size-4 fill-amber-400 text-amber-400" />Level {stats?.level ?? "–"}</p>
        <p className="tabular-nums text-muted-foreground"><b className="text-primary"><CountUp value={stats?.xp} /></b> / {stats?.nextXp ?? "–"} XP</p>
      </div>
      <Progress value={pct} aria-label="XP" className="h-2.5" />
    </div>
  );
}
