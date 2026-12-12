import React from "react";
import { Link } from "react-router-dom";
import { Shield, Github } from "lucide-react";
import { API_BASE } from "../lib/api.js";
import { PublicNavbar } from "./PublicNavbar.jsx";
import { Panel } from "./ui.jsx";

export function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.08H12z" />
      <path fill="#4285F4" d="M21.8 12.2c0-.72-.06-1.41-.19-2.08H12v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48z" />
      <path fill="#FBBC05" d="M5.28 14.28A7.19 7.19 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.4H1.98A11.98 11.98 0 0 0 .7 12c0 1.93.46 3.76 1.28 5.6l3.3-3.32z" />
      <path fill="#34A853" d="M12 22c3.24 0 5.96-1.07 7.95-2.9l-3.3-2.56c-.91.61-2.07.98-3.65.98-2.81 0-5.19-1.9-6.04-4.46L3.66 15.6C5.63 19.52 8.58 22 12 22z" />
      <path fill="#EA4335" d="M12 5.48c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.92 15.24.8 12 .8 8.58.8 5.63 3.28 3.66 7.2l3.3 2.56C7.81 7.38 10.19 5.48 12 5.48z" />
    </svg>
  );
}

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />

      <main className="flex-1 px-4 py-10 sm:py-12">
        <div className="mx-auto max-w-md animate-reveal">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-white">
              <Shield size={24} />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h1>
            <p className="mt-2 text-sm text-muted">{subtitle}</p>
          </div>

          <Panel className="p-6 hover:border-gold/40">
            {children}
            <div className="mt-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-line" />
              <span className="text-xs uppercase tracking-wider text-muted">or</span>
              <div className="h-px flex-1 bg-line" />
            </div>
            <a
              href={`${API_BASE}/api/v1/auth/google`}
              className="mt-4 inline-flex w-full items-center justify-center gap-2.5 rounded-md border border-line bg-panel px-3 py-2.5 text-sm font-medium text-ink transition-colors duration-200 hover:border-gold/60 hover:bg-surfaceRaised"
            >
              <GoogleMark />
              <span>Continue with Google</span>
            </a>
            <a
              href={`${API_BASE}/api/v1/auth/github`}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-2.5 rounded-md border border-line bg-panel px-3 py-2.5 text-sm font-medium text-ink transition-colors duration-200 hover:border-gold/60 hover:bg-surfaceRaised"
            >
              <Github size={16} />
              <span>Continue with GitHub</span>
            </a>
          </Panel>

          {footer}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-xs text-muted">
            <Link to="/privacy-policy" className="hover:text-ink hover:underline">Privacy Policy</Link>
            <span aria-hidden="true">·</span>
            <Link to="/terms-and-conditions" className="hover:text-ink hover:underline">Terms &amp; Conditions</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
