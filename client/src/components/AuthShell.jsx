import React from "react";
import { Link } from "react-router-dom";
import { Shield, Moon, Sun, ArrowLeft } from "lucide-react";
import { API_BASE } from "../lib/api.js";
import { useTheme } from "../theme/ThemeContext.jsx";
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
  const { dark, toggleTheme } = useTheme();

  return (
    <div className="relative min-h-screen px-4 py-8 sm:py-12">
      <div className="mx-auto flex max-w-md items-center justify-between pb-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel/80 px-3 py-1.5 text-xs font-medium text-muted backdrop-blur-md transition-colors hover:border-gold/60 hover:text-ink"
        >
          <ArrowLeft size={13} />
          <span>Home</span>
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-panel/80 px-3 py-1.5 text-xs font-medium text-ink backdrop-blur-md transition-all hover:border-gold/60 hover:bg-surfaceRaised hover:shadow-glow"
          aria-label="Toggle color theme"
        >
          {dark ? <Sun size={14} className="text-gold" /> : <Moon size={14} className="text-brand" />}
          <span>{dark ? "Light" : "Dark"}</span>
        </button>
      </div>

      <div className="mx-auto max-w-md animate-reveal">
        <div className="mb-7 text-center">
          <div className="group relative mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand via-brand to-gold text-white shadow-glow transition-transform duration-300 hover:scale-105">
            <span className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-gold/30 to-brand/30 opacity-60 blur-md transition-opacity group-hover:opacity-100" aria-hidden="true" />
            <Shield size={26} className="relative" />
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
            className="mt-4 inline-flex w-full items-center justify-center gap-2.5 rounded-md border border-line bg-panel/90 px-3 py-2.5 text-sm font-medium text-ink transition-all duration-200 hover:border-gold/60 hover:bg-surfaceRaised hover:shadow-glow"
          >
            <GoogleMark />
            <span>Continue with Google</span>
          </a>
        </Panel>

        {footer}
      </div>
    </div>
  );
}
