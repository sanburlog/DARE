import { Loader2 } from "lucide-react";
import { DifficultyBadge } from "./Badges";
import { cn } from "@/lib/utils";

/**
 * One card in the dare grid. The whole card is a button that accepts the dare.
 */
export function DareCard({ dare, accepted = false, busy = false, disabled = false, onAccept }) {
  const isDisabled = disabled || busy || accepted;
  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => !isDisabled && onAccept && onAccept(dare)}
      aria-label={
        accepted
          ? `${dare.title} — accepted`
          : `Accept dare: ${dare.title}, ${dare.difficulty}, ${dare.points} xp`
      }
      className={cn(
        "glass press group flex min-h-[136px] w-full flex-col rounded-3xl p-4 text-left active:scale-[0.97]",
        accepted
          ? "cursor-default opacity-45 active:scale-100"
          : "hover:border-primary/40 disabled:opacity-60"
      )}
    >
      <div className="flex items-center gap-2">
        <span className="truncate font-mono text-[9px] uppercase leading-none tracking-[0.2em] text-foreground/45">
          {dare.category}
        </span>
        <DifficultyBadge difficulty={dare.difficulty} className="ml-auto" />
      </div>

      <span className="mt-2.5 flex-1 text-[14.5px] font-medium leading-snug tracking-[-0.01em]">
        {dare.title}
      </span>

      <span className="mt-3.5 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] leading-none text-foreground/55 tnum">+{dare.points} xp</span>
        {busy ? (
          <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase leading-none tracking-[0.18em] text-primary">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            Accept
          </span>
        ) : (
          <span
            className={cn(
              "font-mono text-[9.5px] font-semibold uppercase leading-none tracking-[0.18em]",
              accepted
                ? "text-foreground/55"
                : "text-primary [@media(hover:hover)_and_(min-width:768px)]:opacity-0 [@media(hover:hover)_and_(min-width:768px)]:transition-opacity [@media(hover:hover)_and_(min-width:768px)]:duration-200 [@media(hover:hover)_and_(min-width:768px)]:group-hover:opacity-100 [@media(hover:hover)_and_(min-width:768px)]:group-focus-visible:opacity-100"
            )}
          >
            {accepted ? "Accepted" : "Accept"}
          </span>
        )}
      </span>
    </button>
  );
}

export default DareCard;
