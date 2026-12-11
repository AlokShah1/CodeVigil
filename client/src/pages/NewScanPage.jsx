import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Github, FileText, Archive, AlertTriangle } from "lucide-react";
import { api } from "../lib/api.js";
import { PageHeader, Panel, Button, TextInput } from "../components/ui.jsx";

const TYPES = [
  { id: "github", label: "Public GitHub repo", icon: Github, desc: "Scan a public repository by URL." },
  { id: "env", label: ".env file", icon: FileText, desc: "Scan an environment file for exposed secrets." },
  { id: "zip", label: "Project ZIP", icon: Archive, desc: "Scan a ZIP of supported project files." },
];

export function NewScanPage() {
  const navigate = useNavigate();
  const [targetType, setTargetType] = useState("github");
  const [repoUrl, setRepoUrl] = useState("");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (targetType === "github") {
      if (!repoUrl.trim()) { setError("Repository URL is required."); return; }
      try {
        const u = new URL(repoUrl.trim());
        if (u.hostname.toLowerCase() !== "github.com") { setError("Only public github.com repository URLs are supported."); return; }
      } catch { setError("Enter a valid URL."); return; }
    } else {
      if (!file) { setError("Please select a file to scan."); return; }
      if (targetType === "zip" && !file.name.toLowerCase().endsWith(".zip")) { setError("Please select a .zip file."); return; }
      if (file.size > 5 * 1024 * 1024) { setError("File is too large (max 5 MB for uploads in this environment)."); return; }
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("targetType", targetType);
      if (targetType === "github") fd.append("repoUrl", repoUrl.trim());
      if (file) fd.append("file", file);
      // idempotency key per submit attempt
      fd.append("idempotencyKey", crypto.randomUUID());
      const res = await api.createScan(fd);
      navigate(`/scans/${res.scan.id}`);
    } catch (err) {
      setError(err.message || "Could not start scan");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="New scan"
        description="Submit a public GitHub repository or an uploaded file for analysis. Scans are scoped to supported checks and have size/time limits."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <form onSubmit={onSubmit} className="space-y-5">
            <fieldset>
              <legend className="text-sm font-medium text-ink">Scan target</legend>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                {TYPES.map((t) => {
                  const Icon = t.icon;
                  const active = targetType === t.id;
                  return (
                    <label key={t.id} className={`cursor-pointer rounded-lg border p-4 ${active ? "border-brand bg-surfaceRaised" : "border-line bg-panel hover:bg-surfaceRaised"}`}>
                      <input type="radio" name="targetType" value={t.id} checked={active} onChange={() => { setTargetType(t.id); setError(""); setFile(null); }} className="sr-only" />
                      <div className="flex items-start gap-3">
                        <Icon size={18} className={active ? "text-brand" : "text-muted"} />
                        <div>
                          <div className="text-sm font-medium text-ink">{t.label}</div>
                          <div className="mt-1 text-xs text-muted">{t.desc}</div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {targetType === "github" ? (
              <TextInput
                label="Public GitHub repository URL"
                name="repoUrl"
                type="url"
                placeholder="https://github.com/owner/repository"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                hint="Only public repositories are supported. Private repos and personal access tokens are not accepted."
                required
              />
            ) : (
              <div>
                <label className="block">
                  <span className="mb-1 block text-sm font-medium text-ink">{targetType === "env" ? ".env / text file" : "Project ZIP (.zip)"}</span>
                  <input
                    type="file"
                    accept={targetType === "zip" ? ".zip,application/zip" : ".env,.txt,text/plain"}
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="block w-full rounded-md border border-line bg-panel px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-surfaceRaised file:px-3 file:py-1.5 file:text-sm file:font-medium"
                  />
                </label>
                <p className="mt-1 text-xs text-muted">
                  {targetType === "env"
                    ? "Only the selected file is scanned. Raw .env contents are not stored; findings are redacted."
                    : "ZIP entries are validated and extracted safely. Nested archives, symlinks, and unsafe paths are rejected."}
                </p>
                {file ? <p className="mt-2 text-xs text-ink">Selected: <span className="font-mono">{file.name}</span> ({Math.ceil(file.size / 1024)} KB)</p> : null}
              </div>
            )}

            {error ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200" role="alert">{error}</div> : null}

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={submitting}>{submitting ? "Starting scan..." : "Start scan"}</Button>
              <p className="text-xs text-muted">You can follow progress on the next screen.</p>
            </div>
          </form>
        </Panel>

        <Panel className="p-5">
          <h2 className="text-base font-semibold text-ink">Scan scope and limits</h2>
          <div className="mt-4 space-y-4 text-sm text-muted">
            <div>
              <p className="font-medium text-ink">What is checked</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>Common secret patterns in supported text files (redacted in results).</li>
                <li>Dependency manifests (package.json/lockfiles, pinned requirements.txt) against OSV.dev.</li>
                <li>Basic insecure configuration signals (e.g., wildcard CORS, debug enabled).</li>
              </ul>
            </div>
            <div>
              <p className="font-medium text-ink">Limits</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>Public GitHub repos only; no private repos or tokens.</li>
                <li>File count, size, and scan duration limits apply.</li>
                <li>Large or truncated repositories may produce partial results.</li>
                <li>Uploads are processed in isolated staging and cleaned up after scan.</li>
              </ul>
            </div>
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/40 dark:bg-amber-950/40">
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="mt-0.5 text-amber-700 dark:text-amber-300" />
                <p className="text-xs text-amber-900 dark:text-amber-200">A clean scan is not proof of security. Findings can include false positives, and some issues may be missed.</p>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
