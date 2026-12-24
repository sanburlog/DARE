import { motion } from "framer-motion";
import { rankTitle, xpIntoLevel, xpToNextLevel } from "@/lib/game";
import { Skeleton } from "./ui/skeleton";

export function LevelCard({ player, loading }) {
  if (loading && !player) {
    return (
      <div className="glass rounded-3xl p-4 md:p-5" aria-hidden="true">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="mt-4 h-1.5 w-full rounded-full" />
      </div>
    );
  }
  if (!player) return null;

  const level = player.level || 1;
  const rank = rankTitle(level);
  const into = xpIntoLevel(player.xp || 0);
  const pct = Math.max(0, Math.min(100, (into / 250) * 100));

  return (
    <div className="glass rounded-3xl p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-[15px] font-semibold tracking-[-0.015em]">
          <span className="tnum">Level {level}</span> · <span className="text-primary">{rank}</span>
        </p>
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground/45 tnum">
          {xpToNextLevel(player.xp || 0)} xp to next
        </p>
      </div>
      <div
        className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-foreground/10"
        role="progressbar"
        aria-label={`Progress to level ${level + 1}`}
        aria-valuemin={0}
        aria-valuemax={250}
        aria-valuenow={into}
      >
        <motion.div
          className="h-full rounded-full bg-primary"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

export default LevelCard;
