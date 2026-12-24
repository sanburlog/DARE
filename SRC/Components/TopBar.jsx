import { Link, useLocation } from "react-router-dom";
import { Search } from "lucide-react";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { NAV, isNavActive } from "@/lib/nav";
import { warmPath } from "@/lib/resources";
import { cn } from "@/lib/utils";

export function TopBar({ onOpenPalette }) {
  const { pathname } = useLocation();
  return (
    <header className="glass sticky top-0 z-40 !rounded-none !border-x-0 !border-t-0">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-5 md:px-8">
        <Link
          to="/"
          aria-label="Dare — Today"
          className="press shrink-0 rounded-xl active:scale-95"
          onMouseEnter={() => warmPath("/")}
        >
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => {
            const active = isNavActive(pathname, item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? "page" : undefined}
                onMouseEnter={() => warmPath(item.path)}
                className={cn(
                  "press rounded-full px-3.5 py-2 text-[13px] font-medium active:scale-95",
                  active
                    ? "bg-foreground/[0.07] text-foreground"
                    : "text-foreground/50 hover:text-foreground/80"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onOpenPalette}
            className="press hidden h-9 items-center gap-2 rounded-full border border-foreground/10 px-3.5 text-foreground/55 hover:border-primary/40 hover:text-foreground active:scale-95 md:inline-flex"
          >
            <Search className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
            <span className="font-mono text-[9.5px] uppercase leading-none tracking-[0.2em]">Search ⌘K</span>
          </button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export default TopBar;
