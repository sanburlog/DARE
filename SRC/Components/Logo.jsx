import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";

/** Lime rounded square, bold flame, monospace wordmark. */
export function Logo({ className, markOnly = false }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#c3f53f] text-black">
        <Flame className="h-[18px] w-[18px]" strokeWidth={2.6} fill="currentColor" aria-hidden="true" />
      </span>
      {markOnly ? null : (
        <span className="font-mono text-[12.5px] font-semibold leading-none tracking-[0.34em] text-foreground">
          DARE
        </span>
      )}
    </span>
  );
}

export default Logo;
