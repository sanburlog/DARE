import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AUTH_LINK,
  AuthError,
  AuthField,
  AuthLayout,
  AuthSubmit,
  CodeInput,
  DevCode,
  safeReturnTo,
  withReturnTo,
} from "@/components/AuthLayout";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function MfaPage() {
  const { user, ready, signIn } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = safeReturnTo(params.get("returnTo"));

  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState(location.state?.devCode || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.title = "Two-step sign-in — Dare";
  }, []);

  useEffect(() => {
    if (location.state?.devCode) setDevCode(location.state.devCode);
  }, [location.state]);

  if (ready && user) return <Navigate to={returnTo} replace />;

  async function verify(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError("Enter the email on your account.");
      return;
    }
    if (code.length !== 6) {
      setError("Enter the six-digit code.");
      return;
    }
    setBusy(true);
    try {
      const res = await api("/auth/mfa/verify", {
        method: "POST",
        body: { email: trimmed, code },
      });
      signIn(res.user, res.token);
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(err.message || "That code didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    if (resending) return;
    setResending(true);
    setError("");
    setNotice("");
    try {
      const res = await api("/auth/resend", {
        method: "POST",
        body: { email: email.trim().toLowerCase(), purpose: "mfa" },
      });
      if (res.dev_code) setDevCode(res.dev_code);
      setCode("");
      setNotice("New code sent.");
    } catch (err) {
      setError(err.message || "Couldn't send a new code. Try again.");
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Two-step"
      title="One more code."
      subtitle={
        email
          ? `Two-step sign-in is on for ${email}. Enter the six-digit code we sent to finish signing in.`
          : "Enter your email and the six-digit code for two-step sign-in."
      }
      footer={
        <Link to={withReturnTo("/login", returnTo)} className={AUTH_LINK}>
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={verify} className="space-y-4" noValidate>
        {!params.get("email") ? (
          <AuthField
            id="mfa-email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        ) : null}
        <DevCode code={devCode} label="Test mode · sign-in code" />
        <div className="space-y-2">
          <label htmlFor="mfa-code" className="eyebrow block">
            Six-digit code
          </label>
          <CodeInput id="mfa-code" value={code} onChange={setCode} autoFocus={!!params.get("email")} />
        </div>
        <AuthError>{error}</AuthError>
        {notice ? (
          <p className="rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3 text-[13px] text-primary" role="status">
            {notice}
          </p>
        ) : null}
        <AuthSubmit loading={busy} loadingText="Checking…" disabled={code.length !== 6}>
          Finish signing in
        </AuthSubmit>
        <button
          type="button"
          onClick={resend}
          disabled={resending || busy || !email.trim()}
          className="press h-11 w-full rounded-2xl border border-foreground/10 text-[13.5px] font-medium text-foreground/70 hover:border-primary/40 hover:text-foreground disabled:opacity-55 active:scale-[0.97]"
        >
          {resending ? "Sending…" : "Send a new code"}
        </button>
      </form>
    </AuthLayout>
  );
}
