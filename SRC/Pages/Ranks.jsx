import { useEffect } from "react";
import { Flame } from "lucide-react";
import Rise from "@/components/Rise";
import PageHeader from "@/components/PageHeader";
import { Skeleton, SkeletonCard } from "@/components/ui/skeleton";
import { useResource } from "@/lib/cache";
import { fetchRanks } from "@/lib/resources";
import { initials, rankTitle } from "@/lib/game";
import { cn } from "@/lib/utils";

function PodiumSkeleton() {
  return (
    <div aria-label="Loading the ranks">
      <div className="grid grid-cols-3 gap-2.5 md:gap-3.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="glass flex flex-col items-center rounded-3xl px-3 py-5">
            <Skeleton className="h-11 w-11 rounded-full" />
            <Skeleton className="mt-3 h-9 w-9 rounded-full" />
            <Skeleton className="mt-3 h-3 w-20 rounded-full" />
            <Skeleton className="mt-2 h-2.5 w-12 rounded-full" />
            <Skeleton className="mt-2 h-2.5 w-16 rounded-full" />
            <Skeleton className="mt-3 h-3 w-14 rounded-full" />
          </div>
        ))}
      </div>
      <div className="glass mt-3 rounded-3xl p-4 md:p-5">
        <div className="space-y-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-3 w-5 rounded-full" />
              <Skeleton className="h-9 w-9 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-32 rounded-full" />
                <Skeleton className="h-2.5 w-24 rounded-full" />
              </div>
              <Skeleton className="h-3 w-12 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PodiumCard({ player, rank }) {
  const first = rank === 1;
  return (
    <div
      className={cn(
        "glass flex min-w-0 flex-col items-center rounded-3xl px-2 py-5 text-center md:px-4 md:py-6",
        first && "border-primary/40"
      )}
    >
      <span
        className={cn(
          "grid h-11 w-11 place-items-center rounded-full font-mono text-[24px] font-semibold leading-none tracking-[-0.04em] tnum md:h-12 md:w-12 md:text-[28px]",
          first ? "text-primary ring-1 ring-primary/50" : "text-foreground/40"
        )}
      >
        {rank}
      </span>

      <span
        className={cn(
          "mt-3.5 grid h-10 w-10 shrink-0 place-items-center rounded-full border font-mono text-[11.5px] font-semibold tracking-[0.04em] md:h-11 md:w-11",
          first
            ? "border-primary/25 bg-primary/15 text-primary"
            : "border-foreground/10 bg-foreground/[0.06] text-foreground/65"
        )}
        aria-hidden="true"
      >
        {initials(player.displayName)}
      </span>

      <p className="mt-3 w-full truncate text-[13px] font-medium leading-tight">{player.displayName}</p>
      <p className="mt-1 font-mono text-[9px] uppercase leading-none tracking-[0.16em] text-foreground/45 tnum">
        lvl {player.level}
      </p>
      <p className="mt-1.5 text-[11.5px] leading-none text-foreground/65">{rankTitle(player.level)}</p>
      <p className="mt-2.5 font-mono text-[12px] font-semibold leading-none text-primary tnum">
        {player.xp} xp
      </p>
    </div>
  );
}

function RankRow({ player, rank, isMe }) {
  return (
    <li className={cn("flex items-center gap-3 px-4 py-3.5 md:px-5", isMe && "bg-primary/[0.07]")}>
      <span className="w-6 shrink-0 text-center font-mono text-[12px] leading-none text-foreground/40 tnum">
        {rank}
      </span>
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-foreground/10 bg-foreground/[0.06] font-mono text-[10.5px] font-semibold tracking-[0.04em] text-foreground/70"
        aria-hidden="true"
      >
        {initials(player.displayName)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[13.5px] font-medium leading-tight">{player.displayName}</span>
          {isMe ? (
            <span className="shrink-0 font-mono text-[8.5px] font-semibold uppercase leading-none tracking-[0.18em] text-primary">
              you
            </span>
          ) : null}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[9.5px] uppercase leading-none tracking-[0.14em] text-foreground/45">
          <span className="tnum">
            {rankTitle(player.level)} · {player.completedCount} dares
          </span>
          {player.streak > 0 ? (
            <span className="inline-flex items-center gap-0.5 text-ember">
              <Flame className="h-2.5 w-2.5" strokeWidth={2.2} fill="currentColor" aria-hidden="true" />
              <span className="tnum">{player.streak}</span>
            </span>
          ) : null}
        </p>
      </div>
      <span className="shrink-0 text-right font-mono text-[12px] font-semibold leading-none tnum">
        {player.xp}
        <span className="ml-0.5 text-[9px] font-normal text-foreground/40">xp</span>
      </span>
    </li>
  );
}

export default function RanksPage() {
  const { data, loading, error, refresh } = useResource("ranks", fetchRanks);

  useEffect(() => {
    document.title = "Ranks — Dare";
  }, []);

  const players = data?.players || [];
  const myRank = data?.myRank ?? null;
  const top = players.slice(0, 3);
  const rest = players.slice(3);
  const firstLoad = loading && !data;
  const fatal = !!error && !data;

  return (
    <div className="space-y-5 md:space-y-6">
      <Rise delay={0}>
        <PageHeader
          eyebrow="Global"
          title="The fearless list."
          aside={
            myRank != null ? (
              <span className="inline-flex items-center rounded-full border border-foreground/10 bg-foreground/[0.03] px-3 py-1.5 font-mono text-[9.5px] font-semibold uppercase leading-none tracking-[0.16em] text-foreground/60 tnum">
                You are #{myRank}
              </span>
            ) : null
          }
        />
      </Rise>

      <Rise delay={0.05}>
        {fatal ? (
          <div className="glass rounded-3xl px-6 py-10 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.02em]">The ranks didn't load.</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{error.message}</p>
            <button
              type="button"
              onClick={refresh}
              className="press mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground active:scale-[0.97]"
            >
              Try again
            </button>
          </div>
        ) : firstLoad ? (
          <PodiumSkeleton />
        ) : players.length === 0 ? (
          <div className="glass flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
            <p className="text-[16px] font-semibold tracking-[-0.02em]">Nobody on the board yet.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5 md:gap-3.5">
              {top.map((p, i) => (
                <PodiumCard key={p.id} player={p} rank={i + 1} />
              ))}
            </div>

            {rest.length > 0 ? (
              <div className="glass mt-3 overflow-hidden rounded-3xl">
                <ul className="divide-y divide-foreground/10">
                  {rest.map((p, i) => (
                    <RankRow
                      key={p.id}
                      player={p}
                      rank={i + 4}
                      isMe={myRank === i + 4}
                    />
                  ))}
                </ul>
              </div>
            ) : null}

            {myRank != null && myRank > 50 ? (
              <p className="mt-3 text-center font-mono text-[9.5px] uppercase tracking-[0.18em] text-foreground/40">
                You are #{myRank}. Keep logging to break the top fifty.
              </p>
            ) : null}
          </>
        )}
      </Rise>
    </div>
  );
}
