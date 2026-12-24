import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import Rise from "@/components/Rise";
import PageHeader from "@/components/PageHeader";
import DareCard from "@/components/DareCard";
import { FilterPill } from "@/components/MoreDares";
import { SkeletonCard } from "@/components/ui/skeleton";
import { useResource } from "@/lib/cache";
import { fetchBank, fetchToday, patchToday } from "@/lib/resources";
import { CATEGORIES, DIFFICULTIES } from "@/lib/game";
import { api } from "@/lib/api";

export default function DaresPage() {
  const { data: dares, loading, error, refresh } = useResource("bank", fetchBank);
  const { data: todayData } = useResource("today", fetchToday);
  const [difficulty, setDifficulty] = useState("All");
  const [category, setCategory] = useState("All");
  const [busyId, setBusyId] = useState(null);
  const [justAccepted, setJustAccepted] = useState(() => new Set());

  useEffect(() => {
    document.title = "The bank — Dare";
  }, []);

  const acceptedIds = useMemo(() => {
    const set = new Set(justAccepted);
    for (const a of todayData?.accepted || []) set.add(a.dareId);
    return set;
  }, [justAccepted, todayData]);

  const shown = useMemo(() => {
    const list = dares || [];
    return list.filter(
      (d) =>
        (difficulty === "All" || d.difficulty === difficulty) &&
        (category === "All" || d.category === category)
    );
  }, [dares, difficulty, category]);

  const handleAccept = useCallback(
    async (dare) => {
      if (busyId) return;
      if (acceptedIds.has(dare.id)) return;
      setBusyId(dare.id);
      try {
        const res = await api("/assignments/accept", {
          method: "POST",
          body: { dare_id: dare.id },
        });
        setJustAccepted((prev) => {
          const next = new Set(prev);
          next.add(dare.id);
          return next;
        });
        patchToday((cur) => {
          if (!cur) return cur;
          const list = cur.accepted || [];
          if (!res.assignment || list.some((a) => a.id === res.assignment.id)) return cur;
          return { ...cur, accepted: [...list, res.assignment] };
        });
        toast.success("Dare accepted");
      } catch (err) {
        toast.error(err.message || "That didn't save");
      } finally {
        setBusyId(null);
      }
    },
    [busyId, acceptedIds]
  );

  const firstLoad = loading && !dares;
  const fatal = !!error && !dares;

  return (
    <div className="space-y-5 md:space-y-6">
      <Rise delay={0}>
        <PageHeader
          eyebrow="The bank"
          title="Pick your dare."
          subtitle="Two of every difficulty, re-dealt each day. Nothing comes back for a month, and photo proof pays half again."
        />
      </Rise>

      <Rise delay={0.05}>
        <div className="space-y-2.5">
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Filter by difficulty">
            {["All", ...DIFFICULTIES].map((d) => (
              <FilterPill key={d} active={difficulty === d} onClick={() => setDifficulty(d)}>
                {d}
              </FilterPill>
            ))}
          </div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Filter by category">
            {["All", ...CATEGORIES].map((c) => (
              <FilterPill key={c} active={category === c} onClick={() => setCategory(c)} tone="lime">
                {c}
              </FilterPill>
            ))}
          </div>
        </div>
      </Rise>

      <Rise delay={0.1}>
        {fatal ? (
          <div className="glass rounded-3xl px-6 py-10 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.02em]">The bank didn't load.</p>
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
          <div className="grid grid-cols-2 gap-2.5 md:gap-3.5" aria-label="Loading the bank">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <SkeletonCard key={i} className="min-h-[136px]" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="glass flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.02em]">Nothing in that combination yet.</p>
            <p className="mt-1.5 text-[13px] text-muted-foreground">Try another filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 md:gap-3.5">
            {shown.map((dare) => (
              <DareCard
                key={dare.id}
                dare={dare}
                accepted={acceptedIds.has(dare.id)}
                busy={busyId === dare.id}
                disabled={!!busyId}
                onAccept={handleAccept}
              />
            ))}
          </div>
        )}
      </Rise>

      {!firstLoad && !fatal && shown.length > 0 ? (
        <p className="text-center font-mono text-[9.5px] uppercase tracking-[0.18em] text-foreground/35 tnum">
          {shown.length} {shown.length === 1 ? "dare" : "dares"} on the slate
        </p>
      ) : null}
    </div>
  );
}
