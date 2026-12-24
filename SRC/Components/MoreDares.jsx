import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import DareCard from "./DareCard";
import { DIFFICULTIES } from "@/lib/game";
import { cn } from "@/lib/utils";

const FILTERS = ["All", ...DIFFICULTIES];

export function FilterPill({ active, children, onClick, tone = "invert" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "press inline-flex h-8 shrink-0 items-center rounded-full px-3.5 font-mono text-[9.5px] font-semibold uppercase leading-none tracking-[0.16em] active:scale-95",
        active
          ? tone === "invert"
            ? "bg-foreground text-background"
            : "border border-primary/50 bg-primary/10 text-primary"
          : "border border-foreground/10 text-foreground/55 hover:border-primary/40 hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

export function MoreDares({ hand, bankSize, acceptedIds, busyId, onAccept }) {
  const [filter, setFilter] = useState("All");

  const shown = useMemo(
    () => (filter === "All" ? hand : hand.filter((d) => d.difficulty === filter)),
    [hand, filter]
  );

  return (
    <section aria-label="More dares">
      <h2 className="text-[17px] font-semibold tracking-[-0.02em]">More dares</h2>
      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
        Two of every difficulty, re-dealt each day. Nothing comes back for a month.
      </p>

      <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => (
          <FilterPill key={f} active={filter === f} onClick={() => setFilter(f)}>
            {f}
          </FilterPill>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="glass mt-3 rounded-3xl px-5 py-9 text-center">
          <p className="text-[13.5px] text-muted-foreground">Nothing in that combination yet.</p>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2.5 md:gap-3.5">
          {shown.map((dare) => (
            <DareCard
              key={dare.id}
              dare={dare}
              accepted={acceptedIds.has(dare.id)}
              busy={busyId === dare.id}
              disabled={!!busyId}
              onAccept={onAccept}
            />
          ))}
        </div>
      )}

      {bankSize > hand.length ? (
        <Link
          to="/dares"
          className="press mt-4 flex h-12 w-full items-center justify-center rounded-2xl border border-foreground/10 text-[13.5px] font-medium text-foreground/75 hover:border-primary/50 hover:text-foreground active:scale-[0.97]"
        >
          See the rest of today's slate →
        </Link>
      ) : null}
    </section>
  );
}

export default MoreDares;
