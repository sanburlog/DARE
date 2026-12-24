import { Component, useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Flame } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { NAV } from "@/lib/nav";
import { warmAllTabs } from "@/lib/resources";
import { ApiError } from "@/lib/api";
import TopBar from "./TopBar";
import BottomTabs from "./BottomTabs";
import CommandPalette from "./CommandPalette";
import { Skeleton } from "./ui/skeleton";

function FullPageLoading() {
  return (
    <div className="grid min-h-screen place-items-center px-5">
      <div className="glass flex w-full max-w-sm flex-col items-center gap-4 rounded-[28px] px-6 py-10">
        <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-[#c3f53f] text-black">
          <Flame className="h-5 w-5" strokeWidth={2.6} fill="currentColor" aria-hidden="true" />
        </span>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-40" />
        <span className="sr-only">Loading Dare</span>
      </div>
    </div>
  );
}

/** Error component for the authenticated layout (route-level equivalent). */
class ShellErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (error && error.code === "NOT_REGISTERED") {
      return (
        <div className="mx-auto w-full max-w-md px-5 py-16">
          <div className="glass rounded-3xl px-6 py-10 text-center">
            <p className="eyebrow">Not registered</p>
            <p className="mt-4 text-[17px] font-semibold tracking-[-0.02em]">
              This account is signed in, but it isn't a player yet.
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
              Sign out and sign in again to finish setting up your record.
            </p>
            <Link
              to="/"
              className="press mt-6 inline-flex h-11 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground active:scale-[0.97]"
            >
              Back to today
            </Link>
          </div>
        </div>
      );
    }
    return (
      <div className="mx-auto w-full max-w-md px-5 py-16">
        <div className="glass rounded-3xl px-6 py-10 text-center">
          <p className="eyebrow">Something broke</p>
          <p className="mt-4 text-[17px] font-semibold tracking-[-0.02em]">
            That screen hit a snag.
          </p>
          <p className="mt-2 break-words text-[13px] leading-relaxed text-muted-foreground">
            {error.message || "Try again, or head back to today."}
          </p>
          <Link
            to="/"
            className="press mt-6 inline-flex h-11 items-center justify-center rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground active:scale-[0.97]"
          >
            Back to today
          </Link>
        </div>
      </div>
    );
  }
}

/**
 * Client-only authenticated layout. Signed-out visitors go to /login with a
 * returnTo so they land back where they were headed.
 */
export function ProtectedLayout() {
  const { user, ready } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const warmed = useRef(false);

  // Keyboard: ⌘K / Ctrl+K toggles the palette, Alt+1..5 jump between tabs.
  useEffect(() => {
    if (!user) return undefined;
    const onKey = (e) => {
      const key = (e.key || "").toLowerCase();
      if ((e.metaKey || e.ctrlKey) && !e.altKey && key === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const codeMatch = /^Digit([1-5])$/.exec(e.code || "");
        const num = codeMatch ? Number(codeMatch[1]) : /^[1-5]$/.test(e.key || "") ? Number(e.key) : null;
        if (num) {
          e.preventDefault();
          setPaletteOpen(false);
          navigate(NAV[num - 1].path);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [user, navigate]);

  // Warm all five tabs once, when the browser is idle.
  useEffect(() => {
    if (!user || warmed.current) return undefined;
    let cancelled = false;
    let idleId;
    let timer;
    const run = () => {
      if (cancelled || warmed.current) return;
      warmed.current = true;
      warmAllTabs();
    };
    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(run, { timeout: 2500 });
      return () => {
        cancelled = true;
        if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
      };
    }
    timer = setTimeout(run, 1500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [user]);

  // A fresh screen starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Close the palette whenever the route changes.
  useEffect(() => {
    setPaletteOpen(false);
  }, [location.pathname]);

  const openPalette = useCallback(() => setPaletteOpen(true), []);

  if (!ready) return <FullPageLoading />;

  if (!user) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`;
    const target = returnTo && returnTo !== "/" ? `/login?returnTo=${encodeURIComponent(returnTo)}` : "/login";
    return <Navigate to={target} replace />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar onOpenPalette={openPalette} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-28 pt-7 md:px-8 md:pb-20">
        <ShellErrorBoundary resetKey={location.pathname}>
          <Outlet />
        </ShellErrorBoundary>
      </main>
      <BottomTabs />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}

export { ApiError };
export default ProtectedLayout;
