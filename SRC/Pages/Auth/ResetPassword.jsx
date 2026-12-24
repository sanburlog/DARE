import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AUTH_LINK,
  AuthError,
  AuthField,
  AuthLayout,
  AuthSubmit,
  safeReturnTo,
  withReturnTo,
} from "@/components/AuthLayout";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function ResetPasswordPage() {
  const { user, ready } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = safeReturnTo(params.get("returnTo"));

  // The token comes from the link: /reset-password?token=…&email=…
  const token = params.get("token") || "";
  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState(params.get("token") || "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "New password — Dare";
  }, []);

  if (ready && user) return <Navigate to={returnTo} replace />;

  const hasToken = !!token;

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedCode = code.trim();
    if (!trimmedEmail) {
      setError("Enter the email on your account.");
      return;
    }
    if (!trimmedCode) {
      setError("Enter the reset code from your email.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your new password.");
      return;
    }
    if (password !== confirm) {
      setError("Those two passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      await api("/auth/reset", {
        method: "POST",
        body: { email: trimmedEmail, token: trimmedCode, password },
      });
      toast.success("Password updated. Sign in with the new one.");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err.message || "Couldn't reset that password. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="New password"
      title="Set a new one."
      subtitle={
        hasToken
          ? "Your reset code is filled in from the link. Pick a new password and you're back in."
          : "This reset link is missing its token. Enter your email and the six-digit code from the email to continue."
      }
      footer={
        <Link to={withReturnTo("/login", returnTo)} className={AUTH_LINK}>
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <AuthField
          id="reset-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {hasToken ? (
          <div className="space-y-2">
            <p className="eyebrow">Reset code</p>
            <p className="rounded-2xl border border-foreground/10 bg-foreground/[0.025] px-4 py-3 font-mono text-[15px] font-semibold tracking-[0.18em] tnum">
              {token}
            </p>
          </div>
        ) : (
          <AuthField
            id="reset-token"
            label="Reset code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="Six-digit code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
            inputClassName="font-mono tracking-[0.2em] tnum"
          />
        )}
        <AuthField
          id="reset-password"
          label="New password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="At least 8 characters."
        />
        <AuthField
          id="reset-confirm"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Type it again"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <AuthError>{error}</AuthError>
        <AuthSubmit loading={busy} loadingText="Saving…">
          Save new password
        </AuthSubmit>
      </form>
    </AuthLayout>
  );
}
