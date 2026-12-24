import { DifficultyBadge } from "./Badges";

export function AcceptedList({ accepted, onDone }) {
  if (!accepted || accepted.length === 0) return null;

  return (
    <section aria-label="You accepted these">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-[-0.02em]">You accepted these</h2>
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-foreground/40 tnum">
          {String(accepted.length).padStart(2, "0")} active
        </span>
      </div>
      <div className="glass overflow-hidden rounded-3xl">
        <ul className="divide-y divide-foreground/10">
          {accepted.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-4 py-3.5 md:px-5">
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium leading-snug tracking-[-0.01em]">{a.dareTitle}</p>
                <p className="mt-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-foreground/45 tnum">
                  {a.difficulty} · +{a.points} xp
                </p>
              </div>
              <DifficultyBadge difficulty={a.difficulty} className="hidden sm:inline-flex" />
              <button
                type="button"
                onClick={() => onDone && onDone(a)}
                className="press inline-flex h-9 shrink-0 items-center rounded-full border border-foreground/10 px-3.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] text-foreground/80 hover:border-primary/50 hover:text-primary active:scale-95"
              >
                Done →
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default AcceptedList;
