import React from "react";
import { Link } from "react-router-dom";

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="animate-reveal">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">Legal</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Terms and Conditions</h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          These terms govern your use of CodeVigil for scanning public repositories, configuration files, and project archives.
        </p>
      </div>

      <div className="mt-12 space-y-10 border-t border-line pt-10 text-sm leading-relaxed text-muted sm:text-base">
        <section>
          <h2 className="text-lg font-semibold text-ink">1. Appropriate use and authorization</h2>
          <p className="mt-2">
            You may only submit GitHub repository URLs, <code className="font-mono text-xs text-ink">.env</code> files, or <code className="font-mono text-xs text-ink">.zip</code> archives that you own or have authorization to analyze. You agree not to submit private repository credentials or access tokens, malicious archives designed to circumvent extraction limits, or automated traffic intended to disrupt the service.
          </p>
        </section>

        <section className="border-t border-line pt-8">
          <h2 className="text-lg font-semibold text-ink">2. Ownership of submitted content</h2>
          <p className="mt-2">
            You retain full ownership and responsibility for any code, configuration files, and archives you submit. CodeVigil accesses uploaded content temporarily in isolated staging solely to execute your requested scan, produce sanitized findings, and clean up the staged files afterward.
          </p>
        </section>

        <section className="border-t border-line pt-8">
          <h2 className="text-lg font-semibold text-ink">3. Service scope and operational limits</h2>
          <p className="mt-2">
            CodeVigil supports public GitHub repositories, <code className="font-mono text-xs text-ink">.env</code> / text files, and <code className="font-mono text-xs text-ink">.zip</code> archives subject to upload size limits, file-count and byte caps, scan timeouts, and per-user rate and active-scan quotas. Large or truncated repositories may finish with partial coverage, and unsupported lockfile formats (<code className="font-mono text-xs text-ink">yarn.lock</code>, <code className="font-mono text-xs text-ink">pnpm-lock.yaml</code>) are reported as inconclusive.
          </p>
        </section>

        <section className="border-t border-line pt-8">
          <h2 className="text-lg font-semibold text-ink">4. No warranty or security guarantee</h2>
          <p className="mt-2">
            CodeVigil is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis as a review and prioritization aid. Scan findings may contain false positives, miss vulnerabilities, or be affected by external API availability (such as GitHub or OSV.dev). A clean or partial scan does not constitute a security audit, compliance certification, or guarantee that your code is secure.
          </p>
        </section>

        <section className="border-t border-line pt-8">
          <h2 className="text-lg font-semibold text-ink">5. Account controls</h2>
          <p className="mt-2">
            You are responsible for safeguarding your account credentials. You may delete individual scans, clear your scan history, or permanently delete your account at any time from Settings.
          </p>
        </section>
      </div>

      <div className="mt-12 flex flex-wrap items-center gap-4 border-t border-line pt-8 text-sm">
        <Link to="/privacy-policy" className="font-medium text-brand hover:underline">
          Read Privacy Policy
        </Link>
        <span className="text-muted" aria-hidden="true">·</span>
        <Link to="/about" className="text-muted hover:text-ink hover:underline">
          About CodeVigil
        </Link>
      </div>
    </div>
  );
}
