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

export default function LoginPage() {
  const { user, ready, signIn } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = safeReturnTo(params.get("returnTo"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Sign in — Dare";
  }, []);

  if (ready && user) return <Navigate to={returnTo} replace />;

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    const trimmed = email.trim();
    if (!trimmed || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      const res = await api("/auth/login", {
        method: "POST",
        body: { email: trimmed, password },
      });
      if (res.user) {
        signIn(res.user, res.token);
        navigate(returnTo, { replace: true });
        return;
      }
      const nextEmail = res.email || trimmed;
      const q = new URLSearchParams({ email: nextEmail });
      if (returnTo !== "/") q.set("returnTo", returnTo);
      if (res.needs_verification) {
        q.set("step", "verify");
        navigate(`/register?${q.toString()}`, {
          replace: true,
          state: { devCode: res.dev_code || "" },
        });
      } else if (res.mfa) {
        navigate(`/mfa?${q.toString()}`, {
          replace: true,
          state: { devCode: res.dev_code || "" },
        });
      }
    } catch (err) {
      setError(err.message || "Couldn't sign you in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in."
      subtitle="One dare a day. Pick up where you left off."
      footer={
        <>
          New here?{" "}
          <Link to={withReturnTo("/register", returnTo)} className={AUTH_LINK}>
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <AuthField
          id="login-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <AuthField
          id="login-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          right={
            <Link to="/forgot-password" className="text-[12px] font-medium text-primary underline-offset-4 hover:underline">
              Forgot password?
            </Link>
          }
        />
        <AuthError>{error}</AuthError>
        <AuthSubmit loading={busy} loadingText="Signing in…">
          Sign in
        </AuthSubmit>
      </form>
    </AuthLayout>
  );
}
