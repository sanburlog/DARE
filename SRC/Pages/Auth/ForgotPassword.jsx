import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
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

export default function ForgotPasswordPage() {
  const { user, ready } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = safeReturnTo(params.get("returnTo"));

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.title = "Forgot password — Dare";
  }, []);

  if (ready && user) return <Navigate to={returnTo} replace />;

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError("Enter the email on your account.");
      return;
    }
    setBusy(true);
    try {
      const res = await api("/auth/forgot", {
        method: "POST",
        body: { email: trimmed },
      });
      if (res.dev_code) {
        // No mail provider here: carry the code straight to the reset screen.
        navigate(
          `/reset-password?token=${encodeURIComponent(res.dev_code)}&email=${encodeURIComponent(trimmed)}`,
          { replace: true }
        );
        return;
      }
      setSent(true);
    } catch (err) {
      setError(err.message || "Couldn't send that code. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Reset"
      title="Forgot the password."
      subtitle="Put in your email and we'll send a six-digit code so you can set a new one."
      footer={
        <Link to={withReturnTo("/login", returnTo)} className={AUTH_LINK}>
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <p
            className="rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3.5 text-[13.5px] leading-relaxed text-foreground/80"
            role="status"
          >
            If that email has an account, a reset code is on its way. Open the link in that email to
            set a new password.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="press h-11 w-full rounded-2xl border border-foreground/10 text-[13.5px] font-medium text-foreground/70 hover:border-primary/40 hover:text-foreground active:scale-[0.97]"
          >
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <AuthField
            id="forgot-email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <AuthError>{error}</AuthError>
          <AuthSubmit loading={busy} loadingText="Sending…">
            Send reset code
          </AuthSubmit>
        </form>
      )}
    </AuthLayout>
  );
}
