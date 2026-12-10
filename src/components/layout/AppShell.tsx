import * as React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  ChartNoAxesCombined,
  Code2,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';
import { useSession } from '@/features/auth/useSession';
import { cn } from '@/lib/utils';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';

const NAV_ITEMS = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/today', label: 'Today', icon: CalendarCheck, end: false },
  { to: '/app/roadmaps', label: 'Roadmap', icon: Map, end: false },
  { to: '/app/analytics', label: 'Analytics', icon: ChartNoAxesCombined, end: false },
  { to: '/app/settings', label: 'Settings', icon: Settings, end: false },
];

export function AppShell() {
  const { user, signOut } = useSession();
  const navigate = useNavigate();
  const [tabletCollapsed, setTabletCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const initial = (user?.email?.trim().charAt(0) || 'U').toUpperCase();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-bg text-text">
      <a href="#main-content" className="skip-to-content">
        Skip to content
      </a>

      <div className="flex min-h-screen">
        {/* Desktop (>=1024px) & Tablet (>=768px) Sidebar */}
        <aside
          aria-label="Primary navigation"
          className={cn(
            'relative hidden overflow-hidden border-r border-border bg-sidebar transition-[width] duration-150 md:sticky md:top-0 md:flex md:h-screen md:flex-col md:justify-between',
            tabletCollapsed ? 'md:w-[72px] lg:w-60' : 'md:w-56 lg:w-60',
          )}
        >
          <div className="relative z-10">
            <div className="flex h-16 items-center justify-between px-5">
              <Link
                to="/app"
                className="flex items-center gap-2.5 text-[17px] font-bold text-heading"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary text-primary-fg shadow-card">
                  <Code2 className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                </div>
                <span className={cn(tabletCollapsed && 'md:hidden lg:inline')}>Recallr</span>
              </Link>
              <button
                type="button"
                onClick={() => setTabletCollapsed((v) => !v)}
                aria-label={tabletCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden rounded-sm p-1.5 text-text-secondary transition-colors hover:bg-surface-muted hover:text-heading md:inline-flex lg:hidden"
              >
                {tabletCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" strokeWidth={1.8} />
                ) : (
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.8} />
                )}
              </button>
            </div>

            <nav className="mt-2 space-y-1 px-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                        isActive
                          ? 'bg-primary-light font-semibold text-primary-dark'
                          : 'text-text-secondary hover:bg-surface-muted hover:text-heading',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={cn(
                            'h-[18px] w-[18px] shrink-0',
                            isActive ? 'text-primary-dark' : 'text-text-secondary',
                          )}
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                        <span className={cn(tabletCollapsed && 'md:hidden lg:inline')}>
                          {item.label}
                        </span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="relative z-10 p-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-sm px-3 py-2 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-surface-muted hover:text-heading"
            >
              <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span className={cn(tabletCollapsed && 'md:hidden lg:inline')}>Sign out</span>
            </button>
          </div>

          {/* Subtle warm saffron/sand wave decoration */}
          <svg
            aria-hidden="true"
            viewBox="0 0 240 90"
            className="pointer-events-none absolute bottom-0 left-0 w-full opacity-80"
            preserveAspectRatio="none"
          >
            <path d="M0,40 C60,10 130,75 240,30 L240,90 L0,90 Z" fill="#F4EBDD" />
            <path d="M0,62 C80,35 160,85 240,52 L240,90 L0,90 Z" fill="#FCECCB" opacity="0.7" />
          </svg>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
          {/* Mobile Top Bar */}
          <header className="flex h-14 items-center justify-between border-b border-border bg-sidebar px-4 md:hidden">
            <Link to="/app" className="flex items-center gap-2 font-bold text-heading">
              <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-primary text-primary-fg">
                <Code2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </div>
              <span>Recallr</span>
            </Link>
            <div className="flex items-center gap-2">
              <Link
                to="/app/settings"
                aria-label="Account settings"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-fg"
              >
                {initial}
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="rounded-sm p-2 text-text hover:bg-surface-muted"
              >
                <Menu className="h-5 w-5" strokeWidth={1.8} />
              </button>
            </div>
          </header>

          {/* Desktop / Tablet Top Bar */}
          <header className="hidden h-16 items-center justify-end gap-3 px-7 lg:px-8 md:flex">
            <Link
              to="/app/settings"
              title={user?.email ?? 'Account settings'}
              aria-label="Account settings"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-fg shadow-card transition-colors hover:bg-primary-hover"
            >
              {initial}
            </Link>
          </header>

          <main
            id="main-content"
            className="mx-auto w-full max-w-5xl flex-1 px-4 pb-8 pt-2 md:px-7 lg:px-8"
          >
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </main>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 flex md:hidden"
        >
          <button
            type="button"
            aria-label="Close menu backdrop"
            className="fixed inset-0 bg-heading/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-64 flex-col justify-between bg-sidebar p-4 shadow-xl">
            <div>
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="font-bold text-heading">Recallr</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="rounded-sm p-1 text-text-secondary hover:bg-surface-muted"
                >
                  <X className="h-5 w-5" strokeWidth={1.8} />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-primary-light font-semibold text-primary-dark'
                            : 'text-text-secondary hover:bg-surface-muted hover:text-heading',
                        )
                      }
                    >
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-medium text-text-secondary hover:bg-surface-muted hover:text-heading"
            >
              <LogOut className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-border bg-sidebar md:hidden"
      >
        {NAV_ITEMS.slice(0, 4).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium',
                  isActive ? 'font-semibold text-primary-dark' : 'text-text-secondary',
                )
              }
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
