import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import Rise from "@/components/Rise";
import PageHeader from "@/components/PageHeader";
import { DifficultyBadge } from "@/components/Badges";
import { Skeleton } from "@/components/ui/skeleton";
import { useResource, setCache, peek } from "@/lib/cache";
import { fetchYou, patchToday } from "@/lib/resources";
import { initials, rankTitle, relativeTime } from "@/lib/game";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

function StatTile({ label, value }) {
  return (
    <div className="glass rounded-3xl p-4 md:p-5">
      <p className="eyebrow">{label}</p>
      <p className="mt-2 font-mono text-2xl font-semibold leading-none tracking-[-0.03em] tnum">{value ?? 0}</p>
    </div>
  );
}

function YouSkeleton() {
  return (
    <div className="space-y-5 md:space-y-6" aria-label="Loading your record">
      <div className="glass flex items-center gap-4 rounded-3xl p-5">
        <Skeleton className="h-14 w-14 rounded-2xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-28" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="glass rounded-3xl p-4 md:p-5">
            <Skeleton className="h-2.5 w-16 rounded-full" />
            <Skeleton className="mt-3 h-6 w-12 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="glass rounded-3xl p-5">
        <Skeleton className="h-2.5 w-24 rounded-full" />
        <div className="mt-3 flex gap-2.5">
          <Skeleton className="h-12 flex-1" />
          <Skeleton className="h-12 w-20" />
        </div>
      </div>
      <div className="glass rounded-3xl p-5">
        <Skeleton className="h-3.5 w-32" />
        <div className="mt-4 space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3 w-3/4 rounded-full" />
              <Skeleton className="h-2.5 w-1/3 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function YouPage() {
  const { data, loading, error, refresh } = useResource("you", fetchYou);
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    document.title = "You — Dare";
  }, []);

  const player = data?.player || null;
  const completed = data?.completed || [];
  const role = data?.user?.role || user?.role || "user";

  useEffect(() => {
    if (player) setName(player.displayName || "");
  }, [player?.displayName]); // eslint-disable-line react-hooks/exhaustive-deps

  const trimmed = name.trim();
  const dirty = !!player && trimmed.length > 0 && trimmed !== (player.displayName || "");

  const saveName = useCallback(
    async (e) => {
      if (e) e.preventDefault();
      if (!dirty || savingName) return;
      setSavingName(true);
      try {
        const res = await api("/player/name", {
          method: "POST",
          body: { display_name: trimmed },
        });
        patchToday((cur) =>
          cur && cur.player
            ? { ...cur, player: { ...cur.player, displayName: res.player.displayName } }
            : cur
        );
        const cachedYou = peek("you");
        if (cachedYou && cachedYou.player) {
          setCache("you", {
            ...cachedYou,
            player: { ...cachedYou.player, displayName: res.player.displayName },
          });
        }
        setName(res.player.displayName);
        toast.success("Name saved");
        refresh();
      } catch (err) {
        toast.error(err.message || "That didn't save");
      } finally {
        setSavingName(false);
      }
    },
    [dirty, savingName, trimmed, refresh]
  );

  const handleSignOut = useCallback(async () => {
    if (signingOut) return;
    setSigningOut(true);
    await signOut();
    navigate("/login", { replace: true });
  }, [signingOut, signOut, navigate]);

  const firstLoad = loading && !data;
  const fatal = !!error && !data;

  return (
    <div className="space-y-5 md:space-y-6">
      <Rise delay={0}>
        <PageHeader eyebrow="You" title="Your record." />
      </Rise>

      {fatal ? (
        <Rise delay={0.05}>
          <div className="glass rounded-3xl px-6 py-10 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.02em]">Your record didn't load.</p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{error.message}</p>
            <button
              type="button"
              onClick={refresh}
              className="press mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground active:scale-[0.97]"
            >
              Try again
            </button>
          </div>
        </Rise>
      ) : firstLoad ? (
        <Rise delay={0.05}>
          <YouSkeleton />
        </Rise>
      ) : player ? (
        <>
          <Rise delay={0.05}>
            <section className="glass flex items-center gap-4 rounded-3xl p-5 md:p-6" aria-label="Your identity">
              <span
                className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary font-mono text-[17px] font-semibold tracking-[0.04em] text-primary-foreground"
                aria-hidden="true"
              >
                {initials(player.displayName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[18px] font-semibold tracking-[-0.02em] md:text-[20px]">
                  {player.displayName}
                </p>
                <p className="mt-1 font-mono text-[10px] uppercase leading-none tracking-[0.16em] text-foreground/50 tnum">
                  Level {player.level} · {rankTitle(player.level)}
                </p>
              </div>
            </section>
          </Rise>

          <Rise delay={0.08}>
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
              <StatTile label="XP" value={player.xp} />
              <StatTile label="Streak" value={player.streak} />
              <StatTile label="Best streak" value={player.bestStreak} />
              <StatTile label="Dares done" value={player.completedCount} />
            </div>
          </Rise>

          <Rise delay={0.12}>
            <form onSubmit={saveName} className="glass rounded-3xl p-5">
              <label htmlFor="display-name" className="eyebrow block">
                Display name
              </label>
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="display-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={32}
                  autoComplete="nickname"
                  placeholder="What should the ranks call you?"
                  className="h-12 min-w-0 flex-1 rounded-2xl border border-foreground/10 bg-foreground/[0.025] px-4 text-[15px] outline-none transition-colors placeholder:text-foreground/35 focus:border-primary/50"
                />
                <button
                  type="submit"
                  disabled={!dirty || savingName}
                  className="press h-12 shrink-0 rounded-2xl bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:cursor-default disabled:opacity-35 active:scale-[0.97]"
                >
                  {savingName ? "Saving…" : "Save"}
                </button>
              </div>
              <p className="mt-2.5 text-[12px] leading-relaxed text-muted-foreground">
                This is what the ranks and the feed show.
              </p>
            </form>
          </Rise>

          <Rise delay={0.16}>
            <section aria-label="Your best moments">
              <h2 className="mb-3 text-[17px] font-semibold tracking-[-0.02em]">Your best moments</h2>
              {completed.length === 0 ? (
                <div className="glass flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
                  <p className="text-[15px] font-semibold tracking-[-0.02em]">Nothing logged yet.</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                    Today's dare is waiting.
                  </p>
                </div>
              ) : (
                <div className="glass overflow-hidden rounded-3xl">
                  <ul className="divide-y divide-foreground/10">
                    {completed.map((a) => (
                      <li key={a.id} className="flex items-center gap-3 px-4 py-3.5 md:px-5">
                        <div className="min-w-0 flex-1">
                          <p className="text-[14px] font-medium leading-snug tracking-[-0.01em]">
                            {a.dareTitle}
                          </p>
                          <p className="mt-1 font-mono text-[9.5px] uppercase leading-none tracking-[0.14em] text-foreground/45">
                            {relativeTime(a.completedDate)}
                            {a.photoUrl ? " · photo proof" : ""}
                          </p>
                        </div>
                        <DifficultyBadge difficulty={a.difficulty} className="hidden sm:inline-flex" />
                        <span className="shrink-0 font-mono text-[12px] font-semibold leading-none text-primary tnum">
                          +{a.pointsEarned}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </Rise>

          {role === "admin" ? (
            <Rise delay={0.2}>
              <Link
                to="/admin"
                className="press flex h-12 w-full items-center justify-between rounded-2xl border border-foreground/10 px-4 text-[13.5px] font-medium text-foreground/80 hover:border-primary/50 hover:text-foreground active:scale-[0.97]"
              >
                <span>Dare bank →</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-foreground/40">admin</span>
              </Link>
            </Rise>
          ) : null}

          <Rise delay={0.24}>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className={cn(
                "press flex h-12 w-full items-center justify-center rounded-2xl border border-foreground/10 text-[14px] font-medium text-foreground/70 hover:border-destructive/50 hover:text-destructive disabled:opacity-60 active:scale-[0.97]"
              )}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </Rise>
        </>
      ) : (
        <Rise delay={0.05}>
          <div className="glass rounded-3xl px-6 py-12 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.02em]">No record yet.</p>
            <button
              type="button"
              onClick={refresh}
              className="press mt-5 inline-flex h-11 items-center justify-center rounded-2xl border border-foreground/10 px-5 text-sm font-medium active:scale-[0.97]"
            >
              Try again
            </button>
          </div>
        </Rise>
      )}
    </div>
  );
}
