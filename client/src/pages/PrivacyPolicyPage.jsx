import React from "react";
import { Link } from "react-router-dom";

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="animate-reveal">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">Legal</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Privacy Policy</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          This policy describes what data CodeVigil processes based on its application architecture, how uploaded files and findings are handled, and what controls you have over your account.
        </p>
      </div>

      <div className="mt-12 space-y-10 border-t border-line pt-10 text-sm leading-relaxed text-muted sm:text-base">
        <section>
          <h2 className="text-lg font-semibold text-ink">1. Account and authentication data</h2>
          <p className="mt-2">
            When you register or sign in with email and password, CodeVigil stores your display name, normalized email address, a bcrypt-hashed password, and email verification status. If you request email verification or a password reset, short-lived hashed tokens (15-minute expiration) are stored until used or expired.
          </p>
          <p className="mt-3">
            When you sign in with Google or GitHub, CodeVigil receives your verified email address, provider account identifier, and profile name from the provider. Active sessions store a hashed refresh token, session family identifier, expiration timestamp (7-day refresh window), IP address, and browser user-agent string, alongside HttpOnly authentication cookies and a CSRF token cookie.
          </p>
        </section>

        <section className="border-t border-line pt-8">
          <h2 className="text-lg font-semibold text-ink">2. Scan inputs, uploaded files, and findings</h2>
          <p className="mt-2">
            To run a scan, CodeVigil processes the public GitHub repository URL, <code className="font-mono text-xs text-ink">.env</code> / text file, or <code className="font-mono text-xs text-ink">.zip</code> archive you submit (up to configured upload limits, 5 MB by default). Uploaded files are written to temporary staging storage for the background worker and removed after the scan completes, fails, times out, or is cancelled.
          </p>
          <p className="mt-3">
            CodeVigil does not store full source files or raw secret values in its application database. Saved records include scan metadata, coverage counts, calculated risk scores, file paths and line numbers, sanitized findings with redacted excerpts, and any review or dismissal status you set. Exported JSON and PDF reports contain sanitized findings and coverage details only.
          </p>
        </section>

        <section className="border-t border-line pt-8">
          <h2 className="text-lg font-semibold text-ink">3. Third-party services</h2>
          <p className="mt-2">
            CodeVigil communicates with external services only when required by the features you use: Google OAuth (<code className="font-mono text-xs text-ink">accounts.google.com</code> and <code className="font-mono text-xs text-ink">oauth2.googleapis.com</code>) when you sign in with Google; GitHub OAuth (<code className="font-mono text-xs text-ink">github.com</code> and <code className="font-mono text-xs text-ink">api.github.com</code> with <code className="font-mono text-xs text-ink">read:user user:email</code>) when you sign in with GitHub; Resend (<code className="font-mono text-xs text-ink">api.resend.com</code>) when email verification or password-reset messages are sent; GitHub (<code className="font-mono text-xs text-ink">api.github.com</code>) when scanning public GitHub repositories; and OSV.dev (<code className="font-mono text-xs text-ink">api.osv.dev</code>), which receives parsed package ecosystems, names, and resolved versions (never your source code) to check for known advisories.
          </p>
        </section>

        <section className="border-t border-line pt-8">
          <h2 className="text-lg font-semibold text-ink">4. Retention and your data controls</h2>
          <p className="mt-2">
            In Settings, you can configure a preferred scan retention period (1 to 365 days, default 30) and immediately delete individual scans, all scan history, or your entire account (which removes your user record, scans, and findings and revokes active sessions). In the current codebase, automated scheduled purging of expired scans depends on the deployment operator configuring a scheduled cleanup job, and platform backups or infrastructure logs follow the hosting provider&apos;s configuration.
          </p>
        </section>

        <section className="border-t border-line pt-8">
          <h2 className="text-lg font-semibold text-ink">5. Scanner limitations</h2>
          <p className="mt-2">
            Findings are generated by pattern matching, entropy heuristics, starter configuration rules, and external advisory lookups. Results can be incomplete or include false positives, and a clean scan is not a guarantee of security.
          </p>
        </section>
      </div>

      <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-line pt-8 text-sm">
        <Link to="/terms-and-conditions" className="font-medium text-brand hover:underline">
          Read Terms &amp; Conditions
        </Link>
        <span className="text-muted" aria-hidden="true">·</span>
        <Link to="/about" className="text-muted hover:text-ink hover:underline">
          About CodeVigil
        </Link>
      </div>
    </div>
  );
}
