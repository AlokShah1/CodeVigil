import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Shield } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { api, API_BASE } from "../lib/api.js";
import { Button, TextInput, Panel } from "../components/ui.jsx";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const from = location.state?.from?.pathname || "/";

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
    try {
      await api.requestPasswordReset({ email: resetEmail });
      setResetSent(true);
      setResetMessage("If the account exists, a reset code was sent (in test mode to the test recipient).");
    } catch (err) {
      setResetMessage(err.message || "Failed to request password reset");
    }
  };

  const resetMessageClass = resetMessage?.includes("sent")
    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
    : "border-red-200 bg-red-50 text-red-800";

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
            {error ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{error}</div> : null}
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
        <p className="mt-2 text-center text-xs text-muted">
          Not receiving the test code? <a href={`${API_BASE}/api/v1/auth/google`} className="font-medium text-brand hover:underline">Continue with Google</a>
        </p>
        <p className="mt-2 text-center text-sm text-muted">
          <button onClick={() => setShowReset((v) => !v)} className="text-sm text-brand hover:underline">Forgot password?</button>
        </p>
        {showReset ? (
          <Panel className="mt-4 p-5">
            <h2 className="text-base font-semibold text-ink">Reset password</h2>
            <p className="mt-1 text-sm text-muted">Request a password reset code.</p>
            {resetSent || resetMessage ? (
              <div className={`mt-3 rounded-md border px-3 py-2 text-sm ${resetMessageClass}`}>{resetMessage}</div>
            ) : null}
            <form onSubmit={onResetRequest} className="mt-4 space-y-3">
              <TextInput label="Email" name="resetEmail" type="email" autoComplete="email" value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} required />
              <Button type="submit" variant="secondary" className="w-full">Send reset code</Button>
            </form>
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
