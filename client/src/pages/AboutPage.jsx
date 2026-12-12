import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { Panel, Button } from "../components/ui.jsx";

export function AboutPage() {
  const { user } = useAuth();
  const getStartedTo = user ? "/dashboard" : "/register";

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-3xl animate-reveal">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">About</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Practical code and configuration screening with clear limits
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          CodeVigil is built for software developers, repository maintainers, and security analysts who want fast visibility into exposed credentials, known dependency advisories, and common configuration risks without complex setup.
        </p>
      </div>

      <div className="mt-14 grid gap-12 border-t border-line pt-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section>
            <h2 className="text-xl font-semibold text-ink">Purpose and intended users</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Teams frequently need a straightforward check before publishing a repository, handing off a project archive, or reviewing environment configurations. CodeVigil consolidates secret matching, OSV.dev advisory lookups, and starter configuration checks into one workflow—complete with a triage drawer and exportable reports.
            </p>
          </section>

          <section className="border-t border-line pt-8">
            <h2 className="text-xl font-semibold text-ink">Data handling and isolation</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Uploaded ZIP archives and `.env` files are written to temporary staging for the background worker and removed once a scan completes, fails, or is cancelled. CodeVigil does not store full source files or raw secret values in its database—only scan metadata, coverage stats, and sanitized findings with redacted excerpts. You can delete individual scans, clear all scans, or delete your account from Settings.
            </p>
          </section>

          <section className="border-t border-line pt-8">
            <h2 className="text-xl font-semibold text-ink">Confidence ratings and scoring</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Not every signal carries equal certainty. Findings are labeled from <span className="font-medium text-ink">confirmed</span> (such as exact-version OSV.dev matches) to <span className="font-medium text-ink">heuristic</span> and <span className="font-medium text-ink">inconclusive</span> (such as generic secret assignments or unpinned dependency ranges). The 0–100 risk score weights severity and confidence and scales down when coverage is partial or truncated.
            </p>
          </section>
        </div>

        <div className="lg:col-span-5">
          <Panel className="p-6">
            <h2 className="text-base font-semibold text-ink">Explicit scope &amp; boundaries</h2>
            <p className="mt-2 text-sm text-muted">
              CodeVigil is an analysis and prioritization aid, not a security certification or compliance tool.
            </p>
            <dl className="mt-6 divide-y divide-line text-sm">
              <div className="py-3">
                <dt className="font-medium text-ink">Public repositories only</dt>
                <dd className="mt-1 text-muted">Private GitHub repositories and personal access tokens are not accepted.</dd>
              </div>
              <div className="py-3">
                <dt className="font-medium text-ink">Bounded scan execution</dt>
                <dd className="mt-1 text-muted">File counts, individual file sizes, total bytes, and scan duration are capped; truncated trees are marked as partial coverage.</dd>
              </div>
              <div className="py-3">
                <dt className="font-medium text-ink">Lockfile coverage</dt>
                <dd className="mt-1 text-muted">Automated vulnerability lookups resolve npm lockfiles/manifests and pinned requirements.txt; yarn.lock and pnpm-lock.yaml are reported as inconclusive.</dd>
              </div>
              <div className="py-3">
                <dt className="font-medium text-ink">No clean-scan guarantee</dt>
                <dd className="mt-1 text-muted">Heuristic checks can produce false positives or miss issues. Always verify findings and maintain defense in depth.</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>

      <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-8">
        <div>
          <p className="text-base font-semibold text-ink">Explore the scanner or sign in</p>
          <p className="text-sm text-muted">Authenticate with email and password, Google, or GitHub OAuth.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/features">
            <Button variant="secondary">Explore features</Button>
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
