import { Image } from "@/components/ui/image";
import { initials } from "@/lib/game";
import { cn } from "@/lib/utils";

/** Circle avatar: the uploaded image when there is one, initials otherwise. */
export function Avatar({ name, src, className, textClassName }) {
  return (
    <span
      className={cn(
        "relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-foreground/10 bg-primary/15 text-primary",
        className
      )}
      aria-hidden="true"
    >
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          fallback={<span className={cn("font-mono text-[10.5px] font-semibold tracking-[0.04em]", textClassName)}>{initials(name)}</span>}
        />
      ) : (
        <span className={cn("font-mono text-[10.5px] font-semibold tracking-[0.04em]", textClassName)}>
          {initials(name)}
        </span>
      )}
    </span>
  );
}

export default Avatar;
