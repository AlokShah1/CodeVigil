import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth.jsx";
import { AuthShell } from "../components/AuthShell.jsx";
import { Button, TextInput, PasswordInput } from "../components/ui.jsx";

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
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start scanning repositories and project files for common security issues."
      footer={
        <p className="mt-5 text-center text-sm text-muted">
          Already have an account? <Link to="/login" className="font-medium text-brand hover:text-gold hover:underline">Sign in</Link>
        </p>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <TextInput label="Name" name="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
        <TextInput label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <PasswordInput
          label="Password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          hint={password.length > 0 && password.length < 8 ? `${8 - password.length} more character(s) needed.` : "At least 8 characters."}
        />
        {error ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200" role="alert">{error}</div> : null}
        <Button type="submit" className="w-full" disabled={loading}>{loading ? "Creating account..." : "Create account"}</Button>
      </form>
    </AuthShell>
  );
}
