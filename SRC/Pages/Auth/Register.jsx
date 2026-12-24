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

export default function RegisterPage() {
  const { user, ready, signIn } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const email = (params.get("email") || "").trim().toLowerCase();
  const verifyMode = params.get("step") === "verify" && !!email;
  const returnTo = safeReturnTo(params.get("returnTo"));

  // Step 1: create the account.
  const [fullName, setFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Step 2: verify the emailed code.
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState(location.state?.devCode || "");
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    document.title = "Create account — Dare";
  }, []);

  useEffect(() => {
    // A fresh code from the login screen arrives through history state.
    if (location.state?.devCode) setDevCode(location.state.devCode);
  }, [location.state]);

  useEffect(() => {
    setCode("");
    setVerifyError("");
    setNotice("");
  }, [email, verifyMode]);

  if (ready && user) return <Navigate to={returnTo} replace />;

  async function register(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed) {
      setError("Enter your email.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setBusy(true);
    try {
      const res = await api("/auth/register", {
        method: "POST",
        body: { email: trimmed, password, full_name: fullName.trim() },
      });
      const q = new URLSearchParams({ email: res.email || trimmed, step: "verify" });
      if (returnTo !== "/") q.set("returnTo", returnTo);
      navigate(`/register?${q.toString()}`, {
        replace: true,
        state: { devCode: res.dev_code || "" },
      });
    } catch (err) {
      setError(err.message || "Couldn't create that account. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    if (verifying) return;
    setVerifyError("");
    setNotice("");
    if (code.length !== 6) {
      setVerifyError("Enter the six-digit code.");
      return;
    }
    setVerifying(true);
    try {
      const res = await api("/auth/verify", {
        method: "POST",
        body: { email, code },
      });
      signIn(res.user, res.token);
      navigate(returnTo, { replace: true });
    } catch (err) {
      setVerifyError(err.message || "That code didn't work. Try again.");
      setVerifying(false);
    }
  }

  async function resend() {
    if (resending) return;
    setResending(true);
    setVerifyError("");
    setNotice("");
    try {
      const res = await api("/auth/resend", {
        method: "POST",
        body: { email, purpose: "verify" },
      });
      if (res.dev_code) setDevCode(res.dev_code);
      setCode("");
      setNotice("New code sent.");
    } catch (err) {
      setVerifyError(err.message || "Couldn't send a new code. Try again.");
    } finally {
      setResending(false);
    }
  }

  if (verifyMode) {
    return (
      <AuthLayout
        eyebrow="One more step"
        title="Check your email."
        subtitle={`Enter the six-digit code we sent to ${email} to finish setting up your account.`}
        footer={
          <Link to={withReturnTo("/register", returnTo)} className={AUTH_LINK}>
            Use a different email
          </Link>
        }
      >
        <form onSubmit={verify} className="space-y-4" noValidate>
          <DevCode code={devCode} />
          <div className="space-y-2">
            <label htmlFor="verify-code" className="eyebrow block">
              Six-digit code
            </label>
            <CodeInput
              id="verify-code"
              value={code}
              onChange={setCode}
              autoFocus
              aria-describedby={verifyError ? "verify-error" : undefined}
            />
          </div>
          <AuthError>{verifyError}</AuthError>
          {notice ? (
            <p className="rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3 text-[13px] text-primary" role="status">
              {notice}
            </p>
          ) : null}
          <AuthSubmit loading={verifying} loadingText="Verifying…" disabled={code.length !== 6}>
            Verify email
          </AuthSubmit>
          <button
            type="button"
            onClick={resend}
            disabled={resending || verifying}
            className="press h-11 w-full rounded-2xl border border-foreground/10 text-[13.5px] font-medium text-foreground/70 hover:border-primary/40 hover:text-foreground disabled:opacity-55 active:scale-[0.97]"
          >
            {resending ? "Sending…" : "Send a new code"}
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="New account"
      title="Take the dare."
      subtitle="One hard-ish mission a day, a hand of eight optional dares, and proof you actually did them."
      footer={
        <>
          Already have an account?{" "}
          <Link to={withReturnTo("/login", returnTo)} className={AUTH_LINK}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={register} className="space-y-4" noValidate>
        <AuthField
          id="register-name"
          label="Name"
          type="text"
          autoComplete="name"
          placeholder="What should the ranks call you?"
          maxLength={100}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <AuthField
          id="register-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
        />
        <AuthField
          id="register-password"
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 8 characters. Next you'll get a six-digit code by email."
        />
        <AuthError>{error}</AuthError>
        <AuthSubmit loading={busy} loadingText="Creating account…">
          Create account
        </AuthSubmit>
      </form>
    </AuthLayout>
  );
}
