import { useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useNavigate } from "react-router-dom";
import { LogOut, Search } from "lucide-react";
import { Dialog, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { NAV } from "@/lib/nav";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);

  const items = useMemo(() => {
    const goto = NAV.map((n, i) => ({
      id: `go:${n.path}`,
      label: `Go to ${n.label}`,
      icon: n.icon,
      hint: `Alt ${i + 1}`,
      run: () => navigate(n.path),
    }));
    goto.push({
      id: "signout",
      label: "Sign out",
      icon: LogOut,
      hint: "",
      run: async () => {
        await signOut();
        navigate("/login", { replace: true });
      },
    });
    const q = query.trim().toLowerCase();
    if (!q) return goto;
    return goto.filter((it) => it.label.toLowerCase().includes(q));
  }, [query, navigate, signOut]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (active >= items.length) setActive(Math.max(0, items.length - 1));
  }, [items, active]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector(`[data-idx="${active}"]`);
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const choose = (item) => {
    if (!item) return;
    onOpenChange(false);
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (items.length) setActive((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length) setActive((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(items[active]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        {/* Transparent wrapper; the glass panel lives inside it. */}
        <DialogPrimitive.Content
          className="palette-content fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 outline-none"
          onKeyDown={onKeyDown}
          aria-describedby={undefined}
        >
          <DialogTitle className="sr-only">Jump to</DialogTitle>
          <div className="glass overflow-hidden rounded-[26px]">
            <div className="flex items-center gap-3 border-b border-foreground/10 px-4">
              <Search className="h-4 w-4 shrink-0 text-foreground/40" strokeWidth={2} aria-hidden="true" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to…"
                aria-label="Jump to"
                autoComplete="off"
                spellCheck={false}
                className="h-14 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-foreground/35"
              />
              <span className="shrink-0 rounded-full border border-foreground/10 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-foreground/40">
                esc
              </span>
            </div>

            <div ref={listRef} className="max-h-[300px] overflow-y-auto p-1.5" role="listbox" aria-label="Places">
              {items.length === 0 ? (
                <p className="px-3 py-7 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-foreground/40">
                  Nothing by that name.
                </p>
              ) : (
                items.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={i === active}
                      data-idx={i}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(item)}
                      className={cn(
                        "press flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[13.5px] active:scale-[0.99]",
                        i === active
                          ? "bg-foreground/[0.07] text-foreground"
                          : "text-foreground/65"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0 opacity-70" strokeWidth={1.9} aria-hidden="true" />
                      <span className="flex-1 truncate font-medium">{item.label}</span>
                      {item.hint ? (
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-foreground/35">
                          {item.hint}
                        </span>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

export default CommandPalette;
