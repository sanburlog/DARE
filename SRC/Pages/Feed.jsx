import { useCallback, useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import Rise from "@/components/Rise";
import PageHeader from "@/components/PageHeader";
import { DifficultyBadge } from "@/components/Badges";
import Avatar from "@/components/Avatar";
import { Image } from "@/components/ui/image";
import { SkeletonCard } from "@/components/ui/skeleton";
import { useResource, setCache } from "@/lib/cache";
import { fetchFeed } from "@/lib/resources";
import { relativeTime } from "@/lib/game";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

function FeedCard({ item, onToggleLike }) {
  return (
    <article className="glass rounded-3xl p-4">
      <div className="flex items-center gap-3">
        <Avatar name={item.userName} src={item.userAvatar} className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium leading-tight">{item.userName}</p>
          <p className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-foreground/40">
            {relativeTime(item.createdAt)}
          </p>
        </div>
        <DifficultyBadge difficulty={item.difficulty} />
      </div>

      <p className="mt-3 text-[14px] font-medium leading-snug tracking-[-0.01em]">{item.dareTitle}</p>
      {item.caption ? (
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{item.caption}</p>
      ) : null}

      {item.photoUrl ? (
        <div className="relative mt-3 aspect-[4/3] overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/[0.04]">
          <Image
            src={item.photoUrl}
            alt={`Proof of: ${item.dareTitle}`}
            fill
            fallback={
              <span className="absolute inset-0 grid place-items-center px-4 text-center font-mono text-[9.5px] uppercase tracking-[0.18em] text-foreground/35">
                Photo unavailable
              </span>
            }
          />
        </div>
      ) : null}

      <div className="mt-3.5 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onToggleLike(item)}
          aria-pressed={!!item.liked}
          aria-label={item.liked ? `Unlike ${item.userName}'s proof` : `Like ${item.userName}'s proof`}
          className={cn(
            "press inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-mono text-[10px] leading-none tnum active:scale-95",
            item.liked
              ? "border-ember/40 text-ember"
              : "border-foreground/10 text-foreground/55 hover:border-ember/40 hover:text-ember"
          )}
        >
          <Heart
            className="h-3.5 w-3.5"
            strokeWidth={2}
            fill={item.liked ? "currentColor" : "none"}
            aria-hidden="true"
          />
          {item.likeCount}
        </button>
        {item.photoUrl ? (
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-foreground/35">
            photo proof
          </span>
        ) : null}
        <span className="ml-auto font-mono text-[11px] leading-none text-primary tnum">
          +{item.points} xp
        </span>
      </div>
    </article>
  );
}

function FeedSkeleton() {
  return (
    <div className="glass rounded-3xl p-4" aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 animate-pulse rounded-full bg-foreground/[0.04]" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3 w-28 animate-pulse rounded-full bg-foreground/[0.04]" />
          <div className="h-2.5 w-16 animate-pulse rounded-full bg-foreground/[0.04]" />
        </div>
        <div className="h-5 w-14 animate-pulse rounded-full bg-foreground/[0.04]" />
      </div>
      <div className="mt-4 h-3.5 w-4/5 animate-pulse rounded-full bg-foreground/[0.04]" />
      <div className="mt-2 h-3 w-3/5 animate-pulse rounded-full bg-foreground/[0.04]" />
      <div className="mt-5 h-8 w-16 animate-pulse rounded-full bg-foreground/[0.04]" />
    </div>
  );
}

export default function FeedPage() {
  const { data, loading, error, refresh } = useResource("feed", fetchFeed);
  const [items, setItems] = useState(() => data?.items || []);
  const pending = useRef(new Set());

  useEffect(() => {
    document.title = "Feed — Dare";
  }, []);

  useEffect(() => {
    if (data?.items) setItems(data.items);
  }, [data]);

  const publish = useCallback(
    (next) => {
      setItems(next);
      if (data) setCache("feed", { ...data, items: next });
    },
    [data]
  );

  const toggleLike = useCallback(
    async (item) => {
      if (pending.current.has(item.id)) return;
      pending.current.add(item.id);
      const before = items;
      const prevItem = items.find((it) => it.id === item.id);
      if (!prevItem) {
        pending.current.delete(item.id);
        return;
      }
      // Optimistic flip.
      publish(
        items.map((it) =>
          it.id === item.id
            ? {
                ...it,
                liked: !it.liked,
                likeCount: Math.max(0, (it.likeCount || 0) + (it.liked ? -1 : 1)),
              }
            : it
        )
      );
      try {
        const res = await api("/likes/toggle", {
          method: "POST",
          body: { completion_id: item.id },
        });
        setItems((cur) => {
          const next = cur.map((it) =>
            it.id === item.id ? { ...it, liked: !!res.liked, likeCount: res.count } : it
          );
          if (data) setCache("feed", { ...data, items: next });
          return next;
        });
      } catch (err) {
        // Roll back just this card.
        const next = before.map((it) => (it.id === item.id ? prevItem : it));
        publish(next);
        toast.error(err.message || "That didn't save");
      } finally {
        pending.current.delete(item.id);
      }
    },
    [items, data, publish]
  );

  const firstLoad = loading && !data;
  const fatal = !!error && !data;

  return (
    <div className="space-y-5 md:space-y-6">
      <Rise delay={0}>
        <PageHeader eyebrow="Proof" title="What people actually did." />
      </Rise>

      <Rise delay={0.05}>
        {fatal ? (
          <div className="glass rounded-3xl px-6 py-10 text-center">
            <p className="text-[15px] font-semibold tracking-[-0.02em]">The feed didn't load.</p>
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
          <div className="space-y-3" aria-label="Loading the feed">
            <FeedSkeleton />
            <FeedSkeleton />
            <FeedSkeleton />
          </div>
        ) : items.length === 0 ? (
          <div className="glass flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
            <p className="text-[16px] font-semibold tracking-[-0.02em]">The feed is empty.</p>
            <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
              Nobody has logged a dare yet. Finish yours and you open the wall.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <FeedCard key={item.id} item={item} onToggleLike={toggleLike} />
            ))}
          </div>
        )}
      </Rise>
    </div>
  );
}
