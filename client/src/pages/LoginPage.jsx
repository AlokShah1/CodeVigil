import React, { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth.jsx";
import { api } from "../lib/api.js";
import { AuthShell } from "../components/AuthShell.jsx";
import { Button, TextInput, PasswordInput, Panel } from "../components/ui.jsx";

const OAUTH_ERRORS = {
  google_cancelled: "Google sign-in was cancelled.",
  github_cancelled: "GitHub sign-in was cancelled.",
  email_in_use: "This email already has a password-based account. Please sign in with your email and password.",
  email_not_verified: "Your account email from the OAuth provider is not verified.",
  invalid_state: "Sign-in session expired. Please try again.",
  google_auth_unavailable: "Google sign-in is not configured on the server.",
  google_auth_failed: "Google sign-in failed. Please try again.",
  github_auth_unavailable: "GitHub sign-in is not configured on the server.",
  github_auth_failed: "GitHub sign-in failed. Please try again.",
};

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const oauthError = useMemo(() => {
    const code = new URLSearchParams(location.search).get("error");
    return code ? (OAUTH_ERRORS[code] || "Sign in failed. Please try again.") : "";
  }, [location.search]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetStep, setResetStep] = useState("request"); // "request" | "confirm"
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetIsError, setResetIsError] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const from = location.state?.from?.pathname || "/dashboard";
  const displayError = error || oauthError;

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login({ email, password });
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  const onResetRequest = async (e) => {
    e.preventDefault();
    if (!resetEmail) return;
    setResetMessage("");
    setResetIsError(false);
    setResetBusy(true);
    try {
      await api.requestPasswordReset({ email: resetEmail });
      setResetStep("confirm");
      setResetMessage("If the account exists, a reset token was sent to your email.");
    } catch (err) {
      setResetIsError(true);
      setResetMessage(err.message || "Failed to request password reset");
    } finally {
      setResetBusy(false);
    }
  };

  const onResetConfirm = async (e) => {
    e.preventDefault();
    if (!resetEmail || !resetToken || !newPassword) return;
    setResetMessage("");
    setResetIsError(false);
    setResetBusy(true);
    try {
      await api.resetPassword({ email: resetEmail, token: resetToken, newPassword });
      setResetMessage("Password updated. You can now sign in with your new password.");
      setEmail(resetEmail);
      setPassword("");
      setResetToken("");
      setNewPassword("");
      setResetStep("request");
    } catch (err) {
      setResetIsError(true);
      setResetMessage(err.message || "Failed to reset password");
    } finally {
      setResetBusy(false);
    }
  };

  const resetMessageClass = resetIsError
    ? "border-red-200 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200"
    : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200";

  return (
    <AuthShell
      title="Sign in to CodeVigil"
      subtitle="Review scan results and security findings for your projects."
      footer={
        <>
          <p className="mt-5 text-center text-sm text-muted">
            No account? <Link to="/register" className="font-medium text-brand hover:text-gold hover:underline">Create one</Link>
          </p>
          <p className="mt-2 text-center text-sm text-muted">
            <button
              type="button"
              onClick={() => setShowReset((v) => !v)}
              className="text-sm font-medium text-brand hover:text-gold hover:underline"
            >
              {showReset ? "Hide password reset" : "Forgot password?"}
            </button>
          </p>

          {showReset ? (
            <Panel className="mt-4 p-5 animate-reveal hover:border-gold/40">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">Reset password</h2>
                <div className="flex items-center gap-1.5 text-[11px] font-medium">
                  <span className={`rounded-full px-2 py-0.5 ${resetStep === "request" ? "bg-brand text-white" : "bg-surfaceRaised text-muted"}`}>1. Request</span>
                  <span className={`rounded-full px-2 py-0.5 ${resetStep === "confirm" ? "bg-brand text-white" : "bg-surfaceRaised text-muted"}`}>2. Confirm</span>
                </div>
              </div>
              <p className="mt-1 text-sm text-muted">
                {resetStep === "request" ? "Request a password reset token via email." : "Enter the reset token from your email and choose a new password."}
              </p>
              {resetMessage ? (
                <div className={`mt-3 rounded-md border px-3 py-2 text-sm ${resetMessageClass}`}>{resetMessage}</div>
              ) : null}
              {resetStep === "request" ? (
                <form onSubmit={onResetRequest} className="mt-4 space-y-3">
                  <TextInput label="Email" name="resetEmail" type="email" autoComplete="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} required />
                  <Button type="submit" variant="secondary" className="w-full" disabled={resetBusy}>{resetBusy ? "Sending..." : "Send reset code"}</Button>
                  <button type="button" onClick={() => setResetStep("confirm")} className="w-full text-center text-xs text-brand hover:text-gold hover:underline">
                    Already have a reset token?
                  </button>
                </form>
              ) : (
                <form onSubmit={onResetConfirm} className="mt-4 space-y-3">
                  <TextInput label="Email" name="resetEmailConfirm" type="email" autoComplete="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} required />
                  <TextInput label="Reset token" name="resetToken" value={resetToken} onChange={(e) => setResetToken(e.target.value)} required />
                  <PasswordInput label="New password" name="newPassword" autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                  <Button type="submit" variant="secondary" className="w-full" disabled={resetBusy}>{resetBusy ? "Resetting..." : "Set new password"}</Button>
                  <button type="button" onClick={() => setResetStep("request")} className="w-full text-center text-xs text-brand hover:text-gold hover:underline">
                    Request another reset token
                  </button>
                </form>
              )}
            </Panel>
          ) : null}
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <TextInput label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <PasswordInput label="Password" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {displayError ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200" role="alert">{displayError}</div> : null}
        <Button type="submit" className="w-full" disabled={loading}>{loading ? "Signing in..." : "Sign in"}</Button>
      </form>
    </AuthShell>
  );
}
