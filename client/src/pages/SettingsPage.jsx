import React, { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { PageHeader, Panel, Button, TextInput, Badge } from "../components/ui.jsx";

export function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [scanRetentionDays, setScanRetentionDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [verifySent, setVerifySent] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    api.getSettings()
      .then((d) => { if (!mounted) return; setName(d.settings.name); setScanRetentionDays(d.settings.scanRetentionDays); })
      .catch((e) => { if (mounted) setError(e.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setError(""); setMessage("");
    try {
      await api.updateSettings({ name, scanRetentionDays: Number(scanRetentionDays) });
      await refreshUser();
      setMessage("Settings saved.");
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };

  const sendVerification = async () => {
    if (!user?.email) return;
    setVerifyBusy(true); setError(""); setMessage("");
    try {
      await api.requestEmailVerification({ email: user.email });
      setVerifySent(true);
      setMessage("Verification code sent to your email.");
    } catch (e) { setError(e.message); }
    finally { setVerifyBusy(false); }
  };

  const confirmVerification = async (e) => {
    e.preventDefault();
    if (!user?.email || !verifyCode) return;
    setVerifyBusy(true); setError(""); setMessage("");
    try {
      await api.verifyEmailVerification({ email: user.email, code: verifyCode.trim() });
      await refreshUser();
      setVerifyCode("");
      setVerifySent(false);
      setMessage("Email verified.");
    } catch (e) { setError(e.message); }
    finally { setVerifyBusy(false); }
  };

  const deleteScans = async () => {
    if (!window.confirm("Delete all your scans and findings? This cannot be undone.")) return;
    setError(""); setMessage("");
    try { await api.deleteAllScans(); setMessage("All scans deleted."); }
    catch (e) { setError(e.message); }
  };

  const deleteAccount = async () => {
    if (!window.confirm("Delete your account and all associated scans? This cannot be undone.")) return;
    setError(""); setMessage("");
    try { await api.deleteAccount(); window.location.href = "/login"; }
    catch (e) { setError(e.message); }
  };

  return (
    <div>
      <PageHeader title="Settings" description="Manage your profile, session, and data controls." />
      {error ? <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200">{error}</div> : null}
      {message ? <div className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200">{message}</div> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="text-base font-semibold text-ink">Profile</h2>
          <p className="mt-1 text-sm text-muted">Basic account information.</p>
          <form onSubmit={save} className="mt-4 space-y-4">
            <TextInput label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink">Email</span>
                <Badge tone={user?.emailVerified ? "green" : "amber"}>
                  {user?.emailVerified ? "Verified" : "Unverified"}
                </Badge>
              </div>
              <TextInput value={user?.email || ""} disabled readOnly />
            </div>
            <TextInput label="Scan retention (days)" type="number" min={1} max={365} value={scanRetentionDays} onChange={(e) => setScanRetentionDays(e.target.value)} hint="Used as your preferred retention setting. Actual cleanup depends on deployment job configuration." />
            <Button type="submit" disabled={saving || loading}>{saving ? "Saving..." : "Save settings"}</Button>
          </form>

          {!user?.emailVerified && user?.email ? (
            <div className="mt-6 border-t border-line pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">Verify your email</p>
                <Button type="button" variant="secondary" disabled={verifyBusy} onClick={sendVerification}>
                  {verifyBusy ? "Sending..." : (verifySent ? "Resend code" : "Send verification code")}
                </Button>
              </div>
              {verifySent ? (
                <form onSubmit={confirmVerification} className="mt-3 flex flex-wrap items-end gap-2">
                  <TextInput label="6-digit code" value={verifyCode} onChange={(e) => setVerifyCode(e.target.value)} pattern="\d{6}" maxLength={6} required className="flex-1 min-w-[160px]" />
                  <Button type="submit" disabled={verifyBusy}>Verify</Button>
                </form>
              ) : null}
            </div>
          ) : null}
        </Panel>

        <Panel className="p-5">
          <h2 className="text-base font-semibold text-ink">Session</h2>
          <p className="mt-1 text-sm text-muted">Manage your current sign-in.</p>
          <div className="mt-4 space-y-3">
            <Button variant="secondary" onClick={logout}>Sign out</Button>
            <p className="text-xs text-muted">Sessions use secure HttpOnly cookies with refresh rotation.</p>
          </div>
        </Panel>

        <Panel className="p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-ink">Data controls</h2>
          <p className="mt-1 text-sm text-muted">Delete your scans or account. Scan data stores sanitized findings and metadata only (no raw secrets, no full source files).</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={deleteScans}>Delete all my scans</Button>
            <Button variant="danger" onClick={deleteAccount}>Delete account</Button>
          </div>
          <p className="mt-3 text-xs text-muted">Backups (if configured in deployment) may retain deleted data until backup expiration.</p>
        </Panel>
      </div>
    </div>
  );
}
