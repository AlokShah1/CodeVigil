import React, { useState } from "react";
import { NavLink, Outlet, useNavigate, Link } from "react-router-dom";
import { Shield, LayoutDashboard, ScanSearch, History, Settings, LogOut, Plus, Menu, X } from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { useTheme } from "../theme/ThemeContext.jsx";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/scan", label: "New Scan", icon: Plus },
  { to: "/history", label: "History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { toggleTheme, dark: isDark } = useTheme();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const onLogout = async () => {
    await logout();
    navigate("/login");
  };
  return (
    <div className="min-h-screen bg-main text-ink">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-64 shrink-0 border-r border-line bg-panel/90 px-4 py-5 md:block">
          <Link to="/" className="mb-8 flex items-center gap-3 px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand text-white">
              <Shield size={20} />
            </div>
            <div>
              <div className="text-lg font-semibold tracking-tight">CodeVigil</div>
              <div className="text-xs text-muted">Security scanning workspace</div>
            </div>
          </Link>
          <nav aria-label="Main navigation" className="space-y-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    isActive ? "bg-surfaceRaised text-brand" : "text-muted hover:bg-surfaceRaised hover:text-ink"
                  }`
                }
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="mt-8 rounded-lg border border-line bg-surfaceCard p-3">
            <p className="text-xs font-medium text-ink">Scope reminder</p>
            <p className="mt-1 text-xs text-muted">Findings are signals, not proof of security. A clean scan does not guarantee safety.</p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-line bg-panel/90 backdrop-blur">
            <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3 md:hidden">
                <button onClick={() => setMenuOpen((v) => !v)} className="rounded-md border border-line p-2 text-ink" aria-label="Toggle navigation menu">
                  {menuOpen ? <X size={18} /> : <Menu size={18} />}
                </button>
                <Link to="/" className="flex items-center gap-2 font-semibold text-ink">
                  <Shield size={18} className="text-brand" />
                  <span>CodeVigil</span>
                </Link>
              </div>
              <div className="hidden md:block">
                <p className="text-sm text-muted">Scan public repositories and uploaded files for security issues.</p>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={toggleTheme} className="rounded-md border border-line px-3 py-2 text-sm text-ink hover:bg-surfaceRaised" aria-label="Toggle theme">
                  <span className="text-xs">{isDark ? "Dark" : "Light"}</span>
                </button>
                <Link to="/scan" className="inline-flex items-center gap-2 rounded-md bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brandHover">
                  <ScanSearch size={16} />
                  <span className="hidden sm:inline">New scan</span>
                </Link>
                <div className="hidden text-right sm:block">
                  <div className="text-sm font-medium text-ink">{user?.name}</div>
                  <div className="text-xs text-muted">{user?.email}</div>
                </div>
                <button onClick={onLogout} className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm text-ink hover:bg-surfaceRaised" aria-label="Sign out">
                  <LogOut size={16} />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            </div>
            {menuOpen ? (
              <nav aria-label="Mobile navigation" className="flex gap-1 overflow-x-auto border-t border-line px-4 py-2 md:hidden">
                {navItems.map(({ to, label, end }) => (
                  <NavLink key={to} to={to} end={end} className={({isActive}) => `whitespace-nowrap rounded-md px-3 py-1.5 text-sm ${isActive ? "bg-surfaceRaised text-brand font-medium" : "text-muted"}`}>
                    {label}
                  </NavLink>
                ))}
              </nav>
            ) : null}
          </header>
          <main id="main" className="flex-1 px-4 py-6 sm:px-6">
            <Outlet />
          </main>
          <footer className="border-t border-line px-4 py-4 text-xs text-muted sm:px-6">
            CodeVigil provides heuristic and advisory-based findings. Verify results before taking action. Do not treat a clean scan as a security guarantee.
          </footer>
        </div>
      </div>
    </div>
  );
}

function useThemeDark() {
  const { dark } = useTheme();
  return dark;
}
