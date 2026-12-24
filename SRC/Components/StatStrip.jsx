import { Skeleton } from "./ui/skeleton";

const TILES = [
  { key: "streak", label: "Streak days" },
  { key: "xp", label: "Total xp" },
  { key: "completedCount", label: "Done dares" },
  { key: "photoCount", label: "Photo proofs" },
];

export function StatStrip({ player, loading }) {
  if (loading && !player) {
    return (
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3" aria-hidden="true">
        {TILES.map((t) => (
          <div key={t.key} className="glass rounded-3xl p-4 md:p-5">
            <Skeleton className="h-2.5 w-16 rounded-full" />
            <Skeleton className="mt-3 h-6 w-12 rounded-lg" />
          </div>
        ))}
      </div>
    );
  }
  if (!player) return null;

  return (
    <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
      {TILES.map((t) => (
        <div key={t.key} className="glass rounded-3xl p-4 md:p-5">
          <p className="eyebrow">{t.label}</p>
          <p className="mt-2 font-mono text-2xl font-semibold leading-none tracking-[-0.03em] tnum">
            {player[t.key] ?? 0}
          </p>
        </div>
      ))}
    </div>
  );
}

export default StatStrip;
