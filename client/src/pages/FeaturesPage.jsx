import React from "react";
import { Link } from "react-router-dom";
import { KeyRound, PackageSearch, SlidersHorizontal, FileDown, ShieldCheck, CheckSquare, ArrowRight } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { Panel, Button } from "../components/ui.jsx";

const CAPABILITIES = [
  {
    icon: KeyRound,
    title: "Secret & credential detection",
    body: "Scans supported text and environment files for AWS access keys, GitHub tokens, Stripe keys, Slack tokens, Google API keys, private key blocks, JWT-like strings, and high-entropy generic assignments. Matched secrets are redacted before persistence or display.",
  },
  {
    icon: PackageSearch,
    title: "OSV.dev dependency vulnerability checks",
    body: "Parses package.json, package-lock.json, npm-shrinkwrap.json, and requirements.txt and batches exact package versions to OSV.dev, reporting advisory IDs and fixed versions. Unpinned ranges, yarn.lock, and pnpm-lock.yaml are marked inconclusive rather than guessed.",
  },
  {
    icon: SlidersHorizontal,
    title: "Configuration risk rules",
    body: "Evaluates configuration and environment files for common misconfigurations, including wildcard CORS origins, credentials enabled alongside wildcard origins, active debug flags, and permissive ALLOWED_HOSTS settings.",
  },
  {
    icon: FileDown,
    title: "Sanitized JSON & PDF reports",
    body: "Generates downloadable JSON and PDF reports containing scan metadata, coverage counts, risk score formula details, confidence levels, and remediation notes—without raw secrets or full source file contents.",
  },
  {
    icon: ShieldCheck,
    title: "Safe archive & public repo handling",
    body: "Validates uploaded ZIP files against path traversal, symlinks, encrypted entries, nested archives, and decompression ratio limits. Public GitHub repositories are retrieved over allowlisted HTTPS, and staging directories are removed after every scan.",
  },
  {
    icon: CheckSquare,
    title: "Analyst triage & scan history",
    body: "Filter results by severity, category, confidence, or search text; inspect redacted excerpts in a side drawer; mark or bulk-dismiss false positives with documented reasons; and re-run public GitHub scans.",
  },
];

export function FeaturesPage() {
  const { user } = useAuth();
  const getStartedTo = user ? "/dashboard" : "/register";

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-3xl animate-reveal">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">Features</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Focused security checks with explicit coverage
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          CodeVigil focuses on the most common pre-release exposures—leaked credentials, known package advisories, and unsafe configuration defaults—while reporting scan limits honestly.
        </p>
      </div>

      {/* Editorial 2-column capability grid without heavy boxes */}
      <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-2">
        {CAPABILITIES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="border-t border-line pt-6">
            <div className="flex items-center gap-2.5">
              <Icon size={18} className="text-brand" />
              <h2 className="text-lg font-semibold text-ink">{title}</h2>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </div>

      {/* Purposeful comparison panel */}
      <div className="mt-16">
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-6 py-5">
            <h2 className="text-lg font-semibold text-ink">Supported scan targets</h2>
            <p className="mt-1 text-sm text-muted">
              How each target type is ingested and bounded by the scanning worker.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-line bg-surfaceRaised/50 text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-6 py-3 font-medium">Target type</th>
                  <th className="px-6 py-3 font-medium">Accepted input</th>
                  <th className="px-6 py-3 font-medium">Checks run</th>
                  <th className="px-6 py-3 font-medium">Boundaries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr>
                  <td className="px-6 py-4 font-medium text-ink whitespace-nowrap">Public GitHub repository</td>
                  <td className="px-6 py-4 text-muted">Public <code className="font-mono text-xs text-ink">https://github.com/owner/repo</code> URL</td>
                  <td className="px-6 py-4 text-muted">Secrets, dependencies, configuration rules</td>
                  <td className="px-6 py-4 text-muted">Public repos only; file count, size, and timeout caps apply</td>
                </tr>
                <tr>
                  <td className="px-6 py-4 font-medium text-ink whitespace-nowrap">Project ZIP archive</td>
                  <td className="px-6 py-4 text-muted"><code className="font-mono text-xs text-ink">.zip</code> upload (up to 5 MB)</td>
                  <td className="px-6 py-4 text-muted">Secrets, dependencies, configuration rules</td>
                  <td className="px-6 py-4 text-muted">Symlinks, encrypted/nested ZIPs, and unsafe paths rejected</td>
                </tr>
                <tr>
                  <td className="px-6 py-4 font-medium text-ink whitespace-nowrap">.env / text file</td>
                  <td className="px-6 py-4 text-muted"><code className="font-mono text-xs text-ink">.env</code> or plain-text environment file (up to 5 MB)</td>
                  <td className="px-6 py-4 text-muted">Secret patterns, entropy checks, config rules</td>
                  <td className="px-6 py-4 text-muted">Staged file deleted after scan; only redacted excerpts saved</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-8">
        <div>
          <p className="text-base font-semibold text-ink">Ready to inspect a repository or archive?</p>
          <p className="text-sm text-muted">Run a scan in minutes or review how results are scored.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/about">
            <Button variant="secondary">About CodeVigil</Button>
          </Link>
          <Link to={getStartedTo}>
            <Button>
              <span>Get started</span>
              <ArrowRight size={15} />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
