import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, Outlet, useLocation, useNavigate, Link } from "react-router-dom";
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
  Moon,
  Sun,
} from "lucide-react";
import { useAuth } from "../lib/auth.jsx";
import { useTheme } from "../theme/ThemeContext.jsx";

const workspaceItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/scan", label: "New Scan", icon: Plus },
  { to: "/history", label: "History", icon: History },
  { to: "/settings", label: "Settings", icon: Settings },
];

const publicItems = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/features", label: "Features", icon: Layers },
  { to: "/about", label: "About", icon: Info },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { toggleTheme, dark: isDark } = useTheme();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("codevigil_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem("codevigil_sidebar_collapsed", String(collapsed));
    } catch {}
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const onLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate("/login");
  };

  const navLinkClass = ({ isActive }, isCollapsed = false) =>
    `flex items-center rounded-md py-2 text-sm font-medium transition-colors ${
      isCollapsed ? "justify-center px-2" : "gap-3 px-3"
    } ${
      isActive ? "bg-surfaceRaised text-brand" : "text-muted hover:bg-surfaceRaised hover:text-ink"
    }`;

  const renderSidebarContent = (isCollapsed = false, isMobile = false) => (
    <>
      <div className={`mb-6 flex items-center ${isCollapsed ? "justify-center" : "justify-between gap-2 px-1"}`}>
        {!isCollapsed ? (
          <Link to="/" onClick={() => isMobile && setMobileOpen(false)} className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
              <Shield size={18} />
            </div>
            <div className="min-w-0">
              <div className="truncate text-base font-semibold tracking-tight text-ink">CodeVigil</div>
              <div className="truncate text-[11px] text-muted">Security workspace</div>
            </div>
          </Link>
        ) : null}

        <button
          type="button"
          onClick={() => (isMobile ? setMobileOpen(false) : setCollapsed((v) => !v))}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-panel text-ink transition-colors hover:bg-surfaceRaised"
          aria-label={isMobile ? "Close navigation menu" : isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={isMobile ? mobileOpen : !collapsed}
          title={isMobile ? "Close menu" : isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isMobile ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto">
        <div>
          {!isCollapsed ? (
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted">Workspace</p>
          ) : null}
          <nav aria-label="Workspace navigation" className="space-y-1">
            {workspaceItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                title={isCollapsed ? label : undefined}
                aria-label={label}
                onClick={() => isMobile && setMobileOpen(false)}
                className={(state) => navLinkClass(state, isCollapsed)}
              >
                <Icon size={18} className="shrink-0" />
                {!isCollapsed ? <span className="truncate">{label}</span> : null}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="border-t border-line pt-4">
          {!isCollapsed ? (
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted">Site</p>
          ) : null}
          <nav aria-label="Public site navigation" className="space-y-1">
            {publicItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                title={isCollapsed ? label : undefined}
                aria-label={label}
                onClick={() => isMobile && setMobileOpen(false)}
                className={(state) => navLinkClass(state, isCollapsed)}
              >
                <Icon size={18} className="shrink-0" />
                {!isCollapsed ? <span className="truncate">{label}</span> : null}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>

      {!isCollapsed ? (
        <div className="mt-6 space-y-3 border-t border-line pt-4">
          <div className="rounded-lg border border-line bg-surfaceCard p-3">
            <p className="text-xs font-medium text-ink">Scope reminder</p>
            <p className="mt-1 text-xs text-muted">Findings are signals, not proof of security. A clean scan is not a guarantee.</p>
          </div>
          {isMobile ? (
            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-line bg-panel px-3 py-2 text-sm font-medium text-ink hover:bg-surfaceRaised"
            >
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          ) : null}
          <div className="flex items-center gap-3 px-1 text-xs text-muted">
            <Link to="/privacy-policy" onClick={() => isMobile && setMobileOpen(false)} className="hover:text-ink hover:underline">
              Privacy Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link to="/terms-and-conditions" onClick={() => isMobile && setMobileOpen(false)} className="hover:text-ink hover:underline">
              Terms &amp; Conditions
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );

  const mobileDrawer = mobileOpen
    ? createPortal(
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Workspace navigation">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-10 flex w-72 max-w-[85vw] flex-col border-r border-line bg-panel px-4 py-4 shadow-2xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>,
        document.body
      )
    : null;

  return (
    <div className="min-h-screen text-ink">
      <a className="skip-link" href="#main">Skip to content</a>

      <div className="mx-auto flex min-h-screen w-full max-w-[1600px]">
        {/* Desktop collapsible sidebar */}
        <aside
          className={`hidden shrink-0 border-r border-line bg-panel px-3 py-4 transition-[width] duration-200 md:sticky md:top-0 md:flex md:h-screen md:flex-col ${
            collapsed ? "w-[72px]" : "w-64 px-4"
          }`}
        >
          {renderSidebarContent(collapsed, false)}
        </aside>

        {mobileDrawer}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-line bg-panel/95 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-panel text-ink hover:bg-surfaceRaised md:hidden"
                  aria-label="Open navigation menu"
                  aria-expanded={mobileOpen}
                >
                  <Menu size={18} />
                </button>
                <Link to="/" className="flex min-w-0 items-center gap-2 font-semibold text-ink md:hidden">
                  <Shield size={18} className="shrink-0 text-brand" />
                  <span className="truncate">CodeVigil</span>
                </Link>
                <p className="hidden truncate text-sm text-muted md:block">
                  Scan public repositories and uploaded files for security issues.
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-panel px-2.5 text-xs font-medium text-ink hover:bg-surfaceRaised"
                  aria-label="Toggle color theme"
                >
                  {isDark ? <Sun size={14} className="text-gold" /> : <Moon size={14} className="text-brand" />}
                  <span className="hidden sm:inline">{isDark ? "Light" : "Dark"}</span>
                </button>
                <Link
                  to="/scan"
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-brand px-3 text-sm font-medium text-white hover:bg-brandHover"
                >
                  <ScanSearch size={16} />
                  <span className="hidden sm:inline">New scan</span>
                </Link>
                <div className="hidden text-right lg:block">
                  <div className="text-sm font-medium text-ink">{user?.name}</div>
                  <div className="text-xs text-muted">{user?.email}</div>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex h-9 items-center gap-2 rounded-md border border-line bg-panel px-2.5 text-sm text-ink hover:bg-surfaceRaised sm:px-3"
                  aria-label="Sign out"
                >
                  <LogOut size={16} />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            </div>
          </header>

          <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6">
            <Outlet />
          </main>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-4 text-xs text-muted sm:px-6">
            <span>CodeVigil provides heuristic and advisory-based findings. Verify results before taking action.</span>
            <div className="flex items-center gap-4">
              <Link to="/privacy-policy" className="hover:text-ink hover:underline">Privacy Policy</Link>
              <Link to="/terms-and-conditions" className="hover:text-ink hover:underline">Terms &amp; Conditions</Link>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
