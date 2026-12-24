import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import Rise from "@/components/Rise";
import MissionCard from "@/components/MissionCard";
import StatStrip from "@/components/StatStrip";
import LevelCard from "@/components/LevelCard";
import AcceptedList from "@/components/AcceptedList";
import MoreDares from "@/components/MoreDares";
import CompletionSheet from "@/components/CompletionSheet";
import { useResource } from "@/lib/cache";
import { fetchToday, patchToday } from "@/lib/resources";
import {
  countdownLabel,
  dayKey,
  firstName,
  longDate,
  secondsUntilDayEnd,
} from "@/lib/game";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function TodayPage() {
  const { data, loading, error, refresh } = useResource("today", fetchToday);
  const [now, setNow] = useState(() => Date.now());
  const [sheetFor, setSheetFor] = useState(null);
  const [skipping, setSkipping] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [notifPerm, setNotifPerm] = useState(() =>
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );
  const notified = useRef(new Set());

  useEffect(() => {
    document.title = "Today — Dare";
  }, []);

  // Keep the midnight countdown honest without re-rendering constantly.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const player = data?.player || null;
  const mission = data?.mission || null;
  const hand = data?.hand || [];
  const accepted = data?.accepted || [];
  const bankSize = data?.bankSize ?? 0;
  const todayKey = dayKey(0, now);
  const countdown = countdownLabel(secondsUntilDayEnd(now));
  const acceptedIds = useMemo(() => new Set(accepted.map((a) => a.dareId)), [accepted]);

  // A brand-new mission, with alerts on: tell the person it's live.
  useEffect(() => {
    if (!data?.created || !mission || notifPerm !== "granted") return;
    if (notified.current.has(mission.id)) return;
    notified.current.add(mission.id);
    try {
      const n = new Notification("Your dare is live", { body: mission.dareTitle });
      n.onclick = () => {
        try {
          window.focus();
        } catch {
          /* ignore */
        }
        n.close();
      };
    } catch {
      /* some browsers only allow notifications from a service worker */
    }
  }, [data?.created, mission, notifPerm]);

  const requestAlerts = useCallback(async () => {
    if (typeof Notification === "undefined") {
      toast("This browser doesn't do notifications.");
      return;
    }
    if (Notification.permission === "granted") {
      toast("Dare alerts are already on.");
      return;
    }
    if (Notification.permission === "denied") {
      toast("Alerts are blocked in your browser settings.");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPerm(result);
      if (result === "granted") toast("Dare alerts on.");
      else toast("Alerts stayed off. Tap again whenever you want them.");
    } catch {
      toast("This browser doesn't do notifications.");
    }
  }, []);

  const handleSkip = useCallback(
    async (m) => {
      if (skipping || !m) return;
      setSkipping(true);
      try {
        await api("/assignments/skip", {
          method: "POST",
          body: { assignment_id: m.id },
        });
        patchToday((cur) =>
          cur
            ? {
                ...cur,
                mission: cur.mission && cur.mission.id === m.id ? { ...cur.mission, status: "skipped" } : cur.mission,
                accepted: (cur.accepted || []).filter((a) => a.id !== m.id),
              }
            : cur
        );
        toast("Skipped. Tomorrow's dare lands at midnight.");
        refresh();
      } catch (err) {
        toast.error(err.message || "That didn't save");
      } finally {
        setSkipping(false);
      }
    },
    [skipping, refresh]
  );

  const handleAccept = useCallback(
    async (dare) => {
      if (busyId) return;
      setBusyId(dare.id);
      try {
        const res = await api("/assignments/accept", {
          method: "POST",
          body: { dare_id: dare.id },
        });
        patchToday((cur) => {
          if (!cur) return cur;
          const list = cur.accepted || [];
          if (!res.assignment || list.some((a) => a.id === res.assignment.id)) return cur;
          return { ...cur, accepted: [...list, res.assignment] };
        });
        toast.success("Dare accepted");
        refresh();
      } catch (err) {
        toast.error(err.message || "That didn't save");
      } finally {
        setBusyId(null);
      }
    },
    [busyId, refresh]
  );

  const handleSubmitted = useCallback(
    (res) => {
      setSheetFor(null);
      if (res && typeof res.earned === "number") {
        toast.success(res.duplicate ? `Already logged. +${res.earned} xp` : `Logged. +${res.earned} xp`);
      }
      refresh();
    },
    [refresh]
  );

  const alertsOn = notifPerm === "granted";
  const fatal = !!error && !data;

  return (
    <div className="space-y-5 md:space-y-6">
      <Rise delay={0}>
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow-wide">{longDate(now)}</p>
            <h1 className="headline mt-2 text-[1.7rem] md:text-[2.35rem]">
              {firstName(player?.displayName)}, here's today's dare.
            </h1>
          </div>
          <button
            type="button"
            onClick={requestAlerts}
            className={cn(
              "press mt-0.5 inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 font-mono text-[9px] font-semibold uppercase leading-none tracking-[0.16em] active:scale-95",
              alertsOn
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-foreground/10 bg-foreground/[0.03] text-foreground/55 hover:border-primary/40 hover:text-foreground"
            )}
          >
            <Bell className="h-3 w-3" strokeWidth={2.1} aria-hidden="true" />
            {alertsOn ? "Dare alerts on" : "Turn on dare alerts"}
          </button>
        </header>
      </Rise>

      {fatal ? (
        <Rise delay={0.05}>
          <div className="glass rounded-3xl px-6 py-10 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.02em]">Today's dare didn't load.</p>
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
      ) : (
        <>
          <Rise delay={0.05}>
            <MissionCard
              mission={mission}
              loading={loading}
              countdown={countdown}
              todayKey={todayKey}
              onComplete={setSheetFor}
              onSkip={handleSkip}
              skipping={skipping}
            />
          </Rise>

          <Rise delay={0.1}>
            <StatStrip player={player} loading={loading} />
          </Rise>

          <Rise delay={0.14}>
            <LevelCard player={player} loading={loading} />
          </Rise>

          {accepted.length > 0 ? (
            <Rise delay={0.18}>
              <AcceptedList accepted={accepted} onDone={setSheetFor} />
            </Rise>
          ) : null}

          <Rise delay={0.22}>
            {loading && !data ? (
              <div aria-label="More dares loading">
                <div className="h-5 w-28 animate-pulse rounded-full bg-foreground/[0.04]" />
                <div className="mt-3 flex gap-2">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-8 w-16 animate-pulse rounded-full bg-foreground/[0.04]" />
                  ))}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5 md:gap-3.5">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="glass rounded-3xl p-4">
                      <div className="h-2.5 w-14 animate-pulse rounded-full bg-foreground/[0.04]" />
                      <div className="mt-3 h-3.5 w-full animate-pulse rounded-full bg-foreground/[0.04]" />
                      <div className="mt-2 h-3.5 w-2/3 animate-pulse rounded-full bg-foreground/[0.04]" />
                      <div className="mt-5 h-3 w-12 animate-pulse rounded-full bg-foreground/[0.04]" />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <MoreDares
                hand={hand}
                bankSize={bankSize}
                acceptedIds={acceptedIds}
                busyId={busyId}
                onAccept={handleAccept}
              />
            )}
          </Rise>
        </>
      )}

      <CompletionSheet
        assignment={sheetFor}
        open={!!sheetFor}
        onClose={() => setSheetFor(null)}
        onSubmit={handleSubmitted}
      />
    </div>
  );
}
