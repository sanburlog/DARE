import { cn } from "@/lib/utils";

export function PageHeader({ eyebrow, title, subtitle, aside, className }) {
  return (
    <header className={cn("flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="headline mt-2 text-[1.7rem] md:text-[2.35rem]">{title}</h1>
        {subtitle ? (
          <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {aside ? <div className="shrink-0 pb-1">{aside}</div> : null}
    </header>
  );
}

export function EmptyState({ title, line, className }) {
  return (
    <div className={cn("glass flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <p className="text-[15px] font-semibold tracking-[-0.01em]">{title}</p>
      {line ? <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted-foreground">{line}</p> : null}
    </div>
  );
}

export default PageHeader;
