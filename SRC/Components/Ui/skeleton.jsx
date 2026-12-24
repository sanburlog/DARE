import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-2xl bg-foreground/[0.04]", className)}
      {...props}
    />
  );
}

/** A glass card with three stacked bars. */
export function SkeletonCard({ className, lines = 3 }) {
  return (
    <div aria-hidden="true" className={cn("glass rounded-3xl p-4 md:p-5", className)}>
      <div className="space-y-2.5">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton
            key={i}
            className={cn("h-3.5", i === 0 ? "w-1/2" : i === 1 ? "w-full" : "w-3/4")}
          />
        ))}
      </div>
    </div>
  );
}
