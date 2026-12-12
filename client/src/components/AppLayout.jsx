import React, { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useNavigate, Link } from "react-router-dom";
import {
  Shield,
  LayoutDashboard,
  ScanSearch,
  History,
  Settings,
  LogOut,
  Plus,
  Menu,
  X,
  Home,
  Layers,
  Info,
} from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { useTheme } from "../theme/ThemeContext.jsx";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/scan", label: "New Scan", icon: Plus },
  { to: "/history", label: "History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

const publicItems = [
  { to: "/", label: "Home", icon: Home },
  { to: "/features", label: "Features", icon: Layers },
  { to: "/about", label: "About", icon: Info },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { toggleTheme, dark: isDark } = useTheme();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  const onLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen text-ink">
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-64 shrink-0 border-r border-line bg-panel px-4 py-5 md:block">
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
          <header ref={menuRef} className="sticky top-0 z-20 border-b border-line bg-panel/95 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
              <div className="relative flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="rounded-md border border-line bg-panel p-2 text-ink transition-colors hover:bg-surfaceRaised"
                  aria-label="Toggle navigation menu"
                  aria-expanded={menuOpen}
                >
                  {menuOpen ? <X size={18} /> : <Menu size={18} />}
                </button>
                <Link to="/" className="flex items-center gap-2 font-semibold text-ink md:hidden">
                  <Shield size={18} className="text-brand" />
                  <span>CodeVigil</span>
                </Link>
                <p className="hidden text-sm text-muted md:block">
                  Scan public repositories and uploaded files for security issues.
                </p>

                {menuOpen ? (
                  <nav
                    aria-label="Site navigation"
                    className="absolute left-0 top-full z-30 mt-2 hidden w-48 rounded-lg border border-line bg-panel p-1.5 shadow-panel md:block"
                  >
                    <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Pages</p>
                    {publicItems.map(({ to, label, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-ink transition-colors hover:bg-surfaceRaised hover:text-brand"
                      >
                        <Icon size={15} className="text-muted" />
                        <span>{label}</span>
                      </Link>
                    ))}
                  </nav>
                ) : null}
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
              <nav aria-label="Mobile navigation" className="border-t border-line px-4 py-3 md:hidden">
                <div className="flex flex-wrap gap-1">
                  {navItems.map(({ to, label, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `whitespace-nowrap rounded-md px-3 py-1.5 text-sm ${
                          isActive ? "bg-surfaceRaised text-brand font-medium" : "text-muted hover:text-ink"
                        }`
                      }
                    >
                      {label}
                    </NavLink>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-1 border-t border-line pt-2">
                  {publicItems.map(({ to, label }) => (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setMenuOpen(false)}
                      className="whitespace-nowrap rounded-md px-3 py-1.5 text-sm text-muted hover:bg-surfaceRaised hover:text-ink"
                    >
                      {label}
                    </Link>
                  ))}
                </div>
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
