import { Link, useLocation } from "react-router-dom";
import { NAV, isNavActive } from "@/lib/nav";
import { warmPath } from "@/lib/resources";
import { cn } from "@/lib/utils";

export function BottomTabs() {
  const { pathname } = useLocation();
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 px-3 md:hidden"
      style={{ paddingBottom: "max(env(safe-area-inset-bottom), 12px)" }}
    >
      <nav
        aria-label="Tabs"
        className="glass mx-auto flex max-w-lg items-stretch gap-1 !rounded-[22px] p-1.5"
      >
        {NAV.map((item) => {
          const active = isNavActive(pathname, item.path);
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              aria-current={active ? "page" : undefined}
              onMouseEnter={() => warmPath(item.path)}
              className={cn(
                "press flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[16px] py-1.5 active:scale-[0.95]",
                active ? "text-primary" : "text-foreground/45"
              )}
            >
              <Icon
                className="h-[19px] w-[19px]"
                strokeWidth={active ? 2.5 : 1.7}
                aria-hidden="true"
              />
              <span className="font-mono text-[9.5px] uppercase leading-none tracking-[0.12em]">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export default BottomTabs;
