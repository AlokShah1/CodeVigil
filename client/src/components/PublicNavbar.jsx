import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Shield, Menu, X, Moon, Sun, ArrowRight } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { useTheme } from "../theme/ThemeContext.jsx";
import { Button } from "./ui.jsx";

const PUBLIC_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/features", label: "Features" },
  { to: "/about", label: "About" },
];

export function PublicNavbar() {
  const { user, loading, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  const getStartedTo = user ? "/dashboard" : "/register";

  const navLinkClass = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive ? "bg-surfaceRaised text-brand" : "text-muted hover:bg-surfaceRaised/70 hover:text-ink"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-panel/85 backdrop-blur-xl">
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
                Sign out
              </Button>
              <Link to={getStartedTo}>
                <Button>
                  <span>Get started</span>
                  <ArrowRight size={15} />
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="secondary">Sign in</Button>
              </Link>
              <Link to={getStartedTo}>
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
            className="inline-flex items-center justify-center rounded-md border border-line bg-panel p-2 text-ink"
            aria-label="Toggle color theme"
          >
            {dark ? <Sun size={16} className="text-gold" /> : <Moon size={16} className="text-brand" />}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="inline-flex items-center justify-center rounded-md border border-line bg-panel p-2 text-ink"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div className="border-t border-line bg-panel/95 px-4 py-4 backdrop-blur-xl md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {PUBLIC_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-sm font-medium ${isActive ? "bg-surfaceRaised text-brand" : "text-ink hover:bg-surfaceRaised/70"}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
            {loading ? null : user ? (
              <>
                <Link to={getStartedTo} onClick={() => setMenuOpen(false)}>
                  <Button className="w-full">
                    <span>Get started</span>
                    <ArrowRight size={15} />
                  </Button>
                </Link>
                <Button variant="secondary" className="w-full" onClick={() => { setMenuOpen(false); logout(); }}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link to={getStartedTo} onClick={() => setMenuOpen(false)}>
                  <Button className="w-full">
                    <span>Get started</span>
                    <ArrowRight size={15} />
                  </Button>
                </Link>
                <Link to="/login" onClick={() => setMenuOpen(false)}>
                  <Button variant="secondary" className="w-full">Sign in</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
