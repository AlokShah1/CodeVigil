import React, { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { Shield } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { PublicNavbar } from "./PublicNavbar.jsx";

export function PublicLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col text-ink">
      <a className="skip-link" href="#main">Skip to content</a>
      <PublicNavbar />

      <main id="main" className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-panel">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 font-semibold text-ink">
              <Shield size={16} className="text-brand" />
              <span>CodeVigil</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              Heuristic and advisory-based repository scanning. Verify findings before acting.
            </p>
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5 text-sm text-muted">
            <Link to="/" className="hover:text-ink">Home</Link>
            <Link to="/features" className="hover:text-ink">Features</Link>
            <Link to="/about" className="hover:text-ink">About</Link>
            <Link to="/privacy-policy" className="hover:text-ink">Privacy Policy</Link>
            <Link to="/terms-and-conditions" className="hover:text-ink">Terms &amp; Conditions</Link>
            {user ? (
              <Link to="/dashboard" className="font-medium text-brand hover:underline">Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="hover:text-ink">Sign in</Link>
                <Link to="/register" className="font-medium text-brand hover:underline">Get started</Link>
              </>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
