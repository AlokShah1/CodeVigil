import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { Button } from "../components/ui.jsx";

export function HomePage() {
  const { user } = useAuth();
  const getStartedTo = user ? "/dashboard" : "/register";

  return (
    <div>
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 sm:pt-20 lg:pb-24 lg:pt-24">
        <div className="max-w-3xl animate-reveal">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
            Repository &amp; Project Security Auditing
          </p>
          <h1 className="mt-4 text-3xl font-semibold leading-[1.15] tracking-tight text-ink sm:text-5xl sm:leading-[1.12]">
            Catch exposed secrets, vulnerable dependencies, and risky configs before they ship.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            CodeVigil scans public GitHub repositories, project ZIP archives, and environment files in an isolated worker—returning redacted evidence, honest confidence signals, and downloadable JSON or PDF reports.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to={getStartedTo}>
              <Button className="px-5 py-2.5 text-base">
                {user ? <LayoutDashboard size={17} /> : null}
                <span>{user ? "Dashboard" : "Get started"}</span>
                <ArrowRight size={17} />
              </Button>
            </Link>
            <Link to="/features">
              <Button variant="secondary" className="px-5 py-2.5 text-base">
                Explore features
              </Button>
            </Link>
          </div>

          {!user ? (
            <p className="mt-4 text-sm text-muted">
              Already have an account?{" "}
              <Link to="/login" className="font-medium text-brand hover:text-gold hover:underline">
                Sign in
              </Link>
            </p>
          ) : null}
        </div>

        {/* Restrained three-column summary */}
        <div className="mt-16 grid gap-8 border-t border-line pt-10 md:grid-cols-3">
          <div>
            <p className="font-mono text-xs font-medium text-gold">01 / Secrets</p>
            <h2 className="mt-2 text-base font-semibold text-ink">Redacted credential detection</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Matches common API keys, private key blocks, and high-entropy assignments while redacting secret values before storage or display.
            </p>
          </div>
          <div>
            <p className="font-mono text-xs font-medium text-gold">02 / Dependencies</p>
            <h2 className="mt-2 text-base font-semibold text-ink">OSV.dev advisory checks</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Resolves npm manifests, npm lockfiles, and pinned Python requirements against OSV.dev and surfaces fixed versions where available.
            </p>
          </div>
          <div>
            <p className="font-mono text-xs font-medium text-gold">03 / Configurations &amp; Reports</p>
            <h2 className="mt-2 text-base font-semibold text-ink">Triage and sanitized exports</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Flags wildcard CORS, debug flags, and permissive host settings, with full JSON and PDF exports for team review.
            </p>
          </div>
        </div>
      </section>

      {/* Overview connecting to Features & About */}
      <section className="border-t border-line bg-surfaceRaised/35 py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gold">Capabilities</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
              From repository submission to analyst triage
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Submit a public GitHub URL, a `.env` file, or a project `.zip` archive. CodeVigil queues the job, tracks live scan phases, and organizes findings by severity, confidence, and file location so you can review or dismiss items and export clean reports.
            </p>
            <div className="mt-5">
              <Link to="/features" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:text-gold hover:underline">
                <span>View all features &amp; supported targets</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gold">Approach</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">
              Built for transparency, not false guarantees
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Every scan records how many files were discovered, scanned, or skipped, and marks heuristic matches or unresolved lockfiles as inconclusive rather than guessing. Staged uploads are deleted after processing, leaving only sanitized findings.
            </p>
            <div className="mt-5">
              <Link to="/about" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:text-gold hover:underline">
                <span>About CodeVigil &amp; scan scope</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
