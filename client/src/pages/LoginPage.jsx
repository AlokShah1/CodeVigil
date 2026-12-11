import React, { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Shield } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { api, API_BASE } from "../lib/api.js";
import { Button, TextInput, Panel } from "../components/ui.jsx";

const OAUTH_ERRORS = {
  google_cancelled: "Google sign-in was cancelled.",
  email_in_use: "This email already has a password-based account. Please sign in with your email and password.",
  email_not_verified: "Your Google account email is not verified.",
  invalid_state: "Google sign-in session expired. Please try again.",
  google_auth_unavailable: "Google sign-in is not configured on the server.",
  google_auth_failed: "Google sign-in failed. Please try again.",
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

  const from = location.state?.from?.pathname || "/";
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
      setResetMessage("If the account exists, a reset code was sent to your email.");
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
    <div className="min-h-screen px-4 py-10">
      <div className="mx-auto max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-white">
            <Shield size={24} />
          </div>
          <h1 className="text-2xl font-semibold text-ink">Sign in to CodeVigil</h1>
          <p className="mt-2 text-sm text-muted">Review scan results and security findings for your projects.</p>
        </div>
        <Panel className="p-6">
          <form onSubmit={onSubmit} className="space-y-4">
            <TextInput label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <TextInput label="Password" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            {displayError ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200" role="alert">{displayError}</div> : null}
            <Button type="submit" className="w-full" disabled={loading}>{loading ? "Signing in..." : "Sign in"}</Button>
          </form>
          <div className="mt-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-line" />
            <span className="text-xs text-muted">or</span>
            <div className="h-px flex-1 bg-line" />
          </div>
          <a href={`${API_BASE}/api/v1/auth/google`} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink hover:bg-surfaceRaised">Continue with Google</a>
        </Panel>
        <p className="mt-4 text-center text-sm text-muted">
          No account? <Link to="/register" className="font-medium text-brand hover:underline">Create one</Link>
        </p>
        <p className="mt-2 text-center text-sm text-muted">
          <button type="button" onClick={() => setShowReset((v) => !v)} className="text-sm text-brand hover:underline">Forgot password?</button>
        </p>
        {showReset ? (
          <Panel className="mt-4 p-5">
            <h2 className="text-base font-semibold text-ink">Reset password</h2>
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
                <button type="button" onClick={() => setResetStep("confirm")} className="w-full text-center text-xs text-brand hover:underline">
                  Already have a reset token?
                </button>
              </form>
            ) : (
              <form onSubmit={onResetConfirm} className="mt-4 space-y-3">
                <TextInput label="Email" name="resetEmailConfirm" type="email" autoComplete="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} required />
                <TextInput label="Reset token" name="resetToken" value={resetToken} onChange={(e) => setResetToken(e.target.value)} required />
                <TextInput label="New password" name="newPassword" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                <Button type="submit" variant="secondary" className="w-full" disabled={resetBusy}>{resetBusy ? "Resetting..." : "Set new password"}</Button>
                <button type="button" onClick={() => setResetStep("request")} className="w-full text-center text-xs text-brand hover:underline">
                  Request another reset token
                </button>
              </form>
            )}
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
