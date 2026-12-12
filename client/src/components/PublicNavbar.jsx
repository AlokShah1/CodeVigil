import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Shield,
  Menu,
  X,
  Moon,
  Sun,
  ArrowRight,
  Home,
  Layers,
  Info,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { useTheme } from "../theme/ThemeContext.jsx";
import { Button } from "./ui.jsx";

const PUBLIC_LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/features", label: "Features", icon: Layers },
  { to: "/about", label: "About", icon: Info },
];

export function PublicNavbar() {
  const { user, loading, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const navLinkClass = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive ? "bg-surfaceRaised text-brand" : "text-muted hover:bg-surfaceRaised/70 hover:text-ink"
    }`;

  const mobileDrawer = menuOpen
    ? createPortal(
        <div
          className="fixed inset-0 z-50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-10 flex w-72 max-w-[85vw] flex-col border-r border-line bg-panel px-4 py-4 shadow-2xl">
            <div className="mb-6 flex items-center justify-between gap-2 px-1">
              <Link to="/" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white">
                  <Shield size={18} />
                </div>
                <span className="text-base font-semibold tracking-tight text-ink">CodeVigil</span>
              </Link>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-panel text-ink hover:bg-surfaceRaised"
                aria-label="Close navigation menu"
              >
                <X size={18} />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="flex-1 space-y-1 overflow-y-auto">
              {PUBLIC_LINKS.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive ? "bg-surfaceRaised text-brand" : "text-muted hover:bg-surfaceRaised hover:text-ink"
                    }`
                  }
                >
                  <Icon size={18} className="shrink-0" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="mt-6 space-y-2.5 border-t border-line pt-4">
              {loading ? null : user ? (
                <>
                  <Link to="/dashboard" onClick={() => setMenuOpen(false)} className="block w-full">
                    <Button className="w-full">
                      <LayoutDashboard size={15} />
                      <span>Dashboard</span>
                    </Button>
                  </Link>
                  <Button
                    variant="secondary"
                    className="w-full"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                  >
                    <LogOut size={15} />
                    <span>Sign out</span>
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/register" onClick={() => setMenuOpen(false)} className="block w-full">
                    <Button className="w-full">
                      <span>Get started</span>
                      <ArrowRight size={15} />
                    </Button>
                  </Link>
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="block w-full">
                    <Button variant="secondary" className="w-full">
                      Sign in
                    </Button>
                  </Link>
                </>
              )}
              <div className="flex items-center gap-3 px-1 pt-2 text-xs text-muted">
                <Link to="/privacy-policy" onClick={() => setMenuOpen(false)} className="hover:text-ink hover:underline">
                  Privacy Policy
                </Link>
                <span aria-hidden="true">·</span>
                <Link to="/terms-and-conditions" onClick={() => setMenuOpen(false)} className="hover:text-ink hover:underline">
                  Terms &amp; Conditions
                </Link>
              </div>
            </div>
          </aside>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-panel/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 rounded-md">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white">
              <Shield size={18} />
            </div>
            <span className="text-lg font-semibold tracking-tight text-ink">CodeVigil</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {PUBLIC_LINKS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-surfaceRaised"
              aria-label="Toggle color theme"
            >
              {dark ? <Sun size={14} className="text-gold" /> : <Moon size={14} className="text-brand" />}
              <span>{dark ? "Light" : "Dark"}</span>
            </button>

            {loading ? null : user ? (
              <>
                <Button variant="ghost" onClick={logout}>
                  <LogOut size={15} />
                  <span>Sign out</span>
                </Button>
                <Link to="/dashboard">
                  <Button>
                    <LayoutDashboard size={15} />
                    <span>Dashboard</span>
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="secondary">Sign in</Button>
                </Link>
                <Link to="/register">
                  <Button>
                    <span>Get started</span>
                    <ArrowRight size={15} />
                  </Button>
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-panel text-ink"
              aria-label="Toggle color theme"
            >
              {dark ? <Sun size={16} className="text-gold" /> : <Moon size={16} className="text-brand" />}
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-panel text-ink"
              aria-label="Open navigation menu"
              aria-expanded={menuOpen}
            >
              <Menu size={18} />
            </button>
          </div>
        </div>
      </header>
      {mobileDrawer}
    </>
  );
}
