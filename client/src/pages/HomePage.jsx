import React, { useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Shield,
  KeyRound,
  PackageSearch,
  SlidersHorizontal,
  FileDown,
  Archive,
  CheckSquare,
  ArrowRight,
  Github,
  FileText,
  Info,
} from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { PublicNavbar } from "../components/PublicNavbar.jsx";
import { Panel, Button, Badge } from "../components/ui.jsx";

const FEATURES = [
  {
    icon: KeyRound,
    title: "Secret & Credential Detection",
    description:
      "Scans supported source and .env files using pattern rules and Shannon-entropy checks for AWS keys, GitHub tokens, Stripe keys, Slack tokens, private keys, and generic assignments. Secrets are redacted before storage and display.",
  },
  {
    icon: PackageSearch,
    title: "OSV.dev Dependency Checks",
    description:
      "Parses package.json, package-lock.json, npm-shrinkwrap.json, and requirements.txt and queries OSV.dev for known advisories and fixed versions—explicitly marking unpinned ranges or unsupported lockfiles as inconclusive.",
  },
  {
    icon: SlidersHorizontal,
    title: "Configuration Risk Rules",
    description:
      "Inspects configuration and environment files for common misconfigurations including wildcard CORS policies, credentials paired with wildcard origins, enabled debug flags, and overly permissive ALLOWED_HOSTS.",
  },
  {
    icon: FileDown,
    title: "Sanitized JSON & PDF Reports",
    description:
      "Export scan reports as structured JSON or formatted PDF documents containing coverage details, risk score methodology, confidence levels, and remediation guidance—never raw secrets or full source files.",
  },
  {
    icon: Archive,
    title: "Safe ZIP & Public Repo Handling",
    description:
      "Validates uploaded ZIP archives against path traversal, symlinks, nested archives, and decompression ratio limits, and cleans up staged files automatically after scanning.",
  },
  {
    icon: CheckSquare,
    title: "Analyst Triage & History",
    description:
      "Filter findings by severity, type, confidence, or state; review or dismiss false positives individually or in bulk with documented reasons; and re-run public GitHub repository scans.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Choose a target",
    description:
      "Submit a public GitHub repository URL, upload a .env file, or drop a project .zip archive (up to 5 MB) from your workspace.",
    detail: "Supports github.com public repos, .env text files, and ZIP archives.",
  },
  {
    step: "02",
    title: "Queued background scan",
    description:
      "The background worker retrieves or extracts supported files within file-count, size, and timeout limits while updating real scan phases.",
    detail: "Runs secret matching, OSV.dev queries, and configuration checks.",
  },
  {
    step: "03",
    title: "Review, triage & export",
    description:
      "Inspect prioritized findings with redacted excerpts, confidence tags, and remediation steps—then triage or export JSON/PDF reports.",
    detail: "Includes coverage notes so partial or truncated scans are clearly flagged.",
  },
];

export function HomePage({ initialSection = null }) {
  const { user } = useAuth();
  const getStartedTo = user ? "/dashboard" : "/register";

  const scrollToSection = useCallback((sectionId) => {
    if (sectionId === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  useEffect(() => {
    if (initialSection) {
      const t = window.setTimeout(() => scrollToSection(initialSection), 40);
      return () => window.clearTimeout(t);
    }
  }, [initialSection, scrollToSection]);

  return (
    <div className="min-h-screen text-ink flex flex-col">
      <a className="skip-link" href="#main">Skip to content</a>
      <PublicNavbar onNavigateSection={scrollToSection} />

      <main id="main" className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:pb-24 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7 animate-reveal">
              <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-panel/80 px-3 py-1 text-xs font-medium text-ink backdrop-blur-md">
                <Shield size={14} className="text-brand" />
                <span>Repository &amp; Project Security Auditing</span>
              </div>
              <h1 className="mt-5 text-3xl font-semibold tracking-tight text-ink sm:text-5xl sm:leading-[1.12]">
                Catch exposed secrets, vulnerable dependencies, and risky configs before they ship.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
                CodeVigil inspects public GitHub repositories, project ZIP archives, and environment files in an isolated scanning workflow—delivering redacted findings, honest confidence signals, and exportable reports.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to={getStartedTo}>
                  <Button className="px-5 py-2.5 text-base">
                    <span>{user ? "Open dashboard" : "Get started"}</span>
                    <ArrowRight size={17} />
                  </Button>
                </Link>
                <Link to="/features" onClick={(e) => { e.preventDefault(); scrollToSection("features"); }}>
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

            <div className="lg:col-span-5">
              <Panel className="p-6 hover:border-gold/50">
                <div className="flex items-center justify-between gap-2 border-b border-line pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gold">Scan Architecture</p>
                    <h2 className="mt-1 text-lg font-semibold text-ink">What CodeVigil checks</h2>
                  </div>
                  <Badge tone="teal">Public &amp; Uploads</Badge>
                </div>

                <div className="mt-4 space-y-3 text-sm">
                  <div className="rounded-lg border border-line bg-surfaceRaised/70 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">Supported Inputs</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1 text-xs font-medium text-ink">
                        <Github size={13} className="text-brand" /> Public GitHub Repo
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1 text-xs font-medium text-ink">
                        <Archive size={13} className="text-brand" /> Project ZIP
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-1 text-xs font-medium text-ink">
                        <FileText size={13} className="text-brand" /> .env File
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-line bg-surfaceRaised/70 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">Analysis Checks</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-ink">
                      <li className="flex items-center justify-between">
                        <span>Secrets &amp; high-entropy tokens</span>
                        <span className="text-muted">Redacted</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>npm &amp; PyPI advisories</span>
                        <span className="text-muted">OSV.dev</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>CORS, debug &amp; host configs</span>
                        <span className="text-muted">Rule-based</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Sanitized exports</span>
                        <span className="text-muted">JSON &amp; PDF</span>
                      </li>
                    </ul>
                  </div>

                  <div className="flex items-start gap-2 rounded-lg border border-line bg-panel/80 p-3 text-xs text-muted">
                    <Info size={15} className="mt-0.5 shrink-0 text-gold" />
                    <span>
                      Findings include confidence ratings (<span className="font-medium text-ink">confirmed</span> to <span className="font-medium text-ink">inconclusive</span>) and coverage warnings. A clean scan is a signal, not proof of security.
                    </span>
                  </div>
                </div>
              </Panel>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 border-t border-line/80 bg-surfaceRaised/35 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">Capabilities</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Focused checks with transparent coverage
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                Every check in CodeVigil is designed to surface actionable signals without exposing raw credentials or overstating certainty.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <Panel key={title} className="flex flex-col p-5 hover:border-gold/50">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surfaceRaised text-brand">
                    <Icon size={20} />
                  </div>
                  <h3 className="text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
                </Panel>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 border-t border-line/80 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">Workflow</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                How CodeVigil works
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                From submission to triage, every scan follows a bounded, auditable pipeline.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {STEPS.map((item) => (
                <Panel key={item.step} className="p-6 hover:border-gold/50">
                  <span className="inline-block rounded-full border border-gold/40 bg-surfaceRaised px-2.5 py-0.5 font-mono text-xs font-semibold text-brand">
                    Step {item.step}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
                  <p className="mt-4 border-t border-line pt-3 text-xs text-muted">{item.detail}</p>
                </Panel>
              ))}
            </div>
          </div>
        </section>

        {/* About */}
        <section id="about" className="scroll-mt-20 border-t border-line/80 bg-surfaceRaised/35 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-gold">About CodeVigil</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                  Built for developers and analysts who value clarity over noise
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
                  CodeVigil helps software engineers, maintainers, and security reviewers quickly screen public repositories, configuration files, and project archives for common exposure patterns and known dependency advisories.
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                  Uploaded files are processed in temporary staging and cleaned up after each scan. Only sanitized findings, metadata, and redacted excerpts are stored so you can review issues safely and export reports for your team.
                </p>
              </div>

              <div className="lg:col-span-6">
                <Panel className="p-6">
                  <h3 className="text-base font-semibold text-ink">Scope &amp; limitations</h3>
                  <ul className="mt-4 space-y-3 text-sm text-muted">
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                      <span><strong className="font-medium text-ink">Public GitHub repositories only:</strong> Private repositories and personal access tokens are not supported.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                      <span><strong className="font-medium text-ink">Bounded scans:</strong> File count, size, upload, and duration limits apply; truncated trees are clearly marked as partial coverage.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                      <span><strong className="font-medium text-ink">Heuristic &amp; advisory signals:</strong> Secret and configuration rules can produce false positives, and dependency checks rely on supported manifests and OSV.dev availability.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                      <span><strong className="font-medium text-ink">Not a security certification:</strong> CodeVigil assists prioritization and review; a clean scan does not guarantee an application is secure.</span>
                    </li>
                  </ul>
                </Panel>
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="border-t border-line/80 py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <Panel className="p-8 text-center sm:p-10 hover:border-gold/50">
              <h2 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Ready to run your first scan?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                Create an account with email or Google sign-in to start scanning public repositories, project ZIPs, and .env files.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link to={getStartedTo}>
                  <Button className="px-5 py-2.5 text-base">
                    <span>{user ? "Go to dashboard" : "Get started"}</span>
                    <ArrowRight size={17} />
                  </Button>
                </Link>
                {!user ? (
                  <Link to="/login">
                    <Button variant="secondary" className="px-5 py-2.5 text-base">
                      Sign in
                    </Button>
                  </Link>
                ) : (
                  <Link to="/scan">
                    <Button variant="secondary" className="px-5 py-2.5 text-base">
                      Start a new scan
                    </Button>
                  </Link>
                )}
              </div>
            </Panel>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-line bg-panel/75 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 font-semibold text-ink">
              <Shield size={16} className="text-brand" />
              <span>CodeVigil</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              Heuristic and advisory-based security scanning. Verify findings before taking action.
            </p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-sm text-muted">
            <Link to="/" onClick={(e) => { if (["/", "/features", "/about"].includes(window.location.pathname)) { e.preventDefault(); scrollToSection("top"); } }} className="hover:text-ink">
              Home
            </Link>
            <Link to="/features" onClick={(e) => { if (["/", "/features", "/about"].includes(window.location.pathname)) { e.preventDefault(); scrollToSection("features"); } }} className="hover:text-ink">
              Features
            </Link>
            <Link to="/about" onClick={(e) => { if (["/", "/features", "/about"].includes(window.location.pathname)) { e.preventDefault(); scrollToSection("about"); } }} className="hover:text-ink">
              About
            </Link>
            {user ? (
              <Link to="/dashboard" className="font-medium text-brand hover:underline">
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="hover:text-ink">Sign in</Link>
                <Link to="/register" className="font-medium text-brand hover:underline">Create account</Link>
              </>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
