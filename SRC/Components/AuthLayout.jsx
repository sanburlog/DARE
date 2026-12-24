import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import Logo from "./Logo";
import { cn } from "@/lib/utils";

export function safeReturnTo(value) {
  if (typeof value === "string" && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/";
}

export function withReturnTo(path, returnTo) {
  if (!returnTo || returnTo === "/") return path;
  return `${path}${path.includes("?") ? "&" : "?"}returnTo=${encodeURIComponent(returnTo)}`;
}

export const AUTH_LINK =
  "press font-medium text-primary underline-offset-4 hover:underline active:scale-[0.98]";

export function AuthLayout({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col items-center px-5 py-10 md:py-16">
      <Link to="/" aria-label="Dare home" className="press mb-7 rounded-xl active:scale-95">
        <Logo />
      </Link>
      <div className="glass w-full max-w-md rounded-[28px] p-6 md:p-8">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="headline mt-2.5 text-[1.7rem] md:text-[2rem]">{title}</h1>
        {subtitle ? (
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{subtitle}</p>
        ) : null}
        <div className="mt-6">{children}</div>
      </div>
      {footer ? <div className="mt-5 text-center text-[13px] text-muted-foreground">{footer}</div> : null}
    </div>
  );
}

export function AuthField({ id, label, hint, right, inputClassName, className, ...props }) {
  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="eyebrow">
          {label}
        </label>
        {right}
      </div>
      <input
        id={id}
        className={cn(
          "h-12 w-full rounded-2xl border border-foreground/10 bg-foreground/[0.025] px-4 text-[15px] outline-none transition-colors placeholder:text-foreground/35 focus:border-primary/50",
          inputClassName
        )}
        {...props}
      />
      {hint ? <p className="text-[12px] leading-relaxed text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function AuthSubmit({ loading, children, loadingText = "Working…", disabled }) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className="press flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-[15px] font-semibold text-primary-foreground disabled:cursor-default disabled:opacity-55 active:scale-[0.97]"
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {loadingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function AuthError({ children }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-[13px] leading-relaxed text-destructive"
    >
      {children}
    </p>
  );
}

/** Shown in this workspace instead of an email, until a mail provider is connected. */
export function DevCode({ code, label }) {
  if (!code) return null;
  return (
    <div className="rounded-2xl border border-dashed border-primary/40 bg-primary/[0.06] px-4 py-3.5">
      <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-primary/80">
        {label || "Test mode · email delivery isn't connected"}
      </p>
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
        <span className="text-[12.5px] text-muted-foreground">Your code is</span>
        <span className="font-mono text-[22px] font-semibold leading-none tracking-[0.18em] tnum">
          {code}
        </span>
      </p>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
        This workspace has no mail provider connected, so the code is shown here instead of sent.
      </p>
    </div>
  );
}

export function CodeInput({ id = "code", value, onChange, ...props }) {
  return (
    <input
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]*"
      maxLength={6}
      placeholder="······"
      className="h-14 w-full rounded-2xl border border-foreground/10 bg-foreground/[0.025] px-4 text-center font-mono text-[24px] font-semibold tracking-[0.4em] outline-none transition-colors placeholder:text-foreground/25 focus:border-primary/50 tnum"
      {...props}
    />
  );
}
