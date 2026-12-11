import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Shield } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { api, API_BASE } from "../lib/api.js";
import { Button, TextInput, Panel } from "../components/ui.jsx";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register({ name, email, password });
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen px-4 py-10">
      <div className="mx-auto max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-white">
            <Shield size={24} />
          </div>
          <h1 className="text-2xl font-semibold text-ink">Create your account</h1>
          <p className="mt-2 text-sm text-muted">Start scanning repositories and project files for common security issues.</p>
        </div>
        <Panel className="p-6">
          <form onSubmit={onSubmit} className="space-y-4">
            <TextInput label="Name" name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
            <TextInput label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <TextInput label="Password" name="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} hint="At least 8 characters." />
            {error ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200" role="alert">{error}</div> : null}
            <Button type="submit" className="w-full" disabled={loading}>{loading ? "Creating account..." : "Create account"}</Button>
          </form>
          <div className="mt-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-line" />
            <span className="text-xs text-muted">or</span>
            <div className="h-px flex-1 bg-line" />
          </div>
          <a href={`${API_BASE}/api/v1/auth/google`} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink hover:bg-surfaceRaised">Continue with Google</a>
        </Panel>
        <p className="mt-4 text-center text-sm text-muted">
          Already have an account? <Link to="/login" className="font-medium text-brand hover:underline">Sign in</Link>
        </p>
        <p className="mt-2 text-center text-xs text-muted">
          Not receiving the test code? <a href={`${API_BASE}/api/v1/auth/google`} className="font-medium text-brand hover:underline">Continue with Google</a>
        </p>
      </div>
    </div>
  );
}
