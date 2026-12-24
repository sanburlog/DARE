import { Check, Clock } from "lucide-react";
import { CategoryPill, DifficultyBadge } from "./Badges";
import { Skeleton } from "./ui/skeleton";
import { dayKey, photoBonus } from "@/lib/game";
import { cn } from "@/lib/utils";

export function MissionSkeleton() {
  return (
    <div className="glass squircle rounded-[32px] p-5 md:p-8" aria-hidden="true">
      <div className="flex items-center gap-2">
        <Skeleton className="h-6 w-32 rounded-full" />
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-16 rounded-full" />
        <Skeleton className="ml-auto h-3 w-20 rounded-full" />
      </div>
      <div className="mt-6 space-y-3">
        <Skeleton className="h-9 w-[88%] rounded-xl md:h-12" />
        <Skeleton className="h-9 w-[52%] rounded-xl md:h-12" />
      </div>
      <div className="mt-7 grid max-w-md grid-cols-2 gap-2.5">
        <Skeleton className="h-[68px]" />
        <Skeleton className="h-[68px]" />
      </div>
      <Skeleton className="mt-6 h-12 w-full rounded-2xl md:w-56" />
      <span className="sr-only">Loading today's dare</span>
    </div>
  );
}

function Badge({ state }) {
  if (state === "completed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1.5 font-mono text-[9.5px] font-semibold uppercase leading-none tracking-[0.16em] text-primary">
        <Check className="h-3 w-3" strokeWidth={2.8} aria-hidden="true" />
        Daily cleared
      </span>
    );
  }
  const live = state === "active";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[9.5px] font-semibold uppercase leading-none tracking-[0.16em]",
        live ? "bg-primary text-primary-foreground" : "bg-foreground/[0.07] text-foreground/50"
      )}
    >
      <span className="relative flex h-1.5 w-1.5">
        {live ? (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary-foreground opacity-60" />
        ) : null}
        <span
          className={cn(
            "relative inline-flex h-1.5 w-1.5 rounded-full",
            live ? "bg-primary-foreground" : "bg-foreground/45"
          )}
        />
      </span>
      Daily mission
    </span>
  );
}

export function MissionCard({ mission, loading, countdown, todayKey, onComplete, onSkip, skipping }) {
  if (loading && !mission) return <MissionSkeleton />;

  if (!mission) {
    return (
      <div className="glass squircle rounded-[32px] px-6 py-14 text-center">
        <p className="text-[16px] font-semibold tracking-[-0.02em]">No mission today. The bank is empty.</p>
      </div>
    );
  }

  const today = todayKey || dayKey(0);
  const fresh = mission.assignedDate === today;
  const completed = mission.status === "completed";
  const skipped = mission.status === "skipped";
  const active = mission.status === "active" && fresh;
  const dead = !completed && !active;
  const state = completed ? "completed" : active ? "active" : "dead";
  const withPhoto = mission.points + photoBonus(mission.points);

  return (
    <section
      aria-label="Daily mission"
      className="glass squircle relative overflow-hidden rounded-[32px] p-5 md:p-8"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge state={state} />
        <CategoryPill category={mission.category} />
        <DifficultyBadge difficulty={mission.difficulty} />
        <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-foreground/45 tnum">
          <Clock className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
          {countdown}
        </span>
      </div>

      <h2 className="headline mt-5 max-w-[24ch] text-balance text-[1.7rem] md:max-w-[26ch] md:text-[2.6rem]">
        {mission.dareTitle}
      </h2>

      <div className="mt-6 grid max-w-md grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.025] px-4 py-3">
          <p className="eyebrow">Reward</p>
          <p className="mt-1.5 font-mono text-[15px] font-semibold tracking-[-0.02em] tnum">
            +{mission.points} xp
          </p>
        </div>
        <div className="rounded-2xl border border-foreground/10 bg-foreground/[0.025] px-4 py-3">
          <p className="eyebrow">With photo</p>
          <p className="mt-1.5 font-mono text-[15px] font-semibold tracking-[-0.02em] tnum">
            +{withPhoto} xp
          </p>
        </div>
      </div>

      <div className="mt-6">
        {completed ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/10 px-4 py-3.5">
            <span className="inline-flex min-w-0 items-center gap-2 text-[14px] font-medium">
              <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={2.6} aria-hidden="true" />
              <span className="tnum">+{mission.pointsEarned} xp earned</span>
            </span>
            <span className="shrink-0 font-mono text-[9.5px] uppercase tracking-[0.16em] text-primary/80">
              {mission.photoUrl ? "photo proof" : "logged"}
            </span>
          </div>
        ) : dead ? (
          <p className="rounded-2xl border border-foreground/10 px-4 py-3.5 font-mono text-[10.5px] uppercase leading-relaxed tracking-[0.12em] text-foreground/45">
            {skipped
              ? "Skipped. Tomorrow's dare lands at midnight."
              : "This dare ended at midnight."}
          </p>
        ) : (
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => onComplete && onComplete(mission)}
              className="press flex h-12 w-full items-center justify-center rounded-2xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground active:scale-[0.97] sm:flex-1"
            >
              Mark complete →
            </button>
            <button
              type="button"
              onClick={() => onSkip && onSkip(mission)}
              disabled={skipping}
              className="press flex h-12 w-full items-center justify-center rounded-2xl border border-foreground/10 px-5 text-[14px] font-medium text-foreground/70 hover:border-primary/40 hover:text-foreground disabled:opacity-60 active:scale-[0.97] sm:w-auto"
            >
              {skipping ? "Skipping…" : "Not today"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default MissionCard;
