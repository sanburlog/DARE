import { CATEGORY_CLASS_LIGHT, DIFFICULTY_CLASS_LIGHT } from "@/lib/game";
import { cn } from "@/lib/utils";

export function DifficultyBadge({ difficulty, className }) {
  if (!difficulty) return null;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase leading-none tracking-[0.18em]",
        DIFFICULTY_CLASS_LIGHT[difficulty] || "border-foreground/10 bg-foreground/[0.04] text-foreground/60",
        className
      )}
    >
      {difficulty}
    </span>
  );
}

export function CategoryPill({ category, className }) {
  if (!category) return null;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase leading-none tracking-[0.16em]",
        CATEGORY_CLASS_LIGHT[category] || "border-foreground/10 bg-foreground/[0.04] text-foreground/60",
        className
      )}
    >
      {category}
    </span>
  );
}
