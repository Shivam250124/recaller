import * as React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Brain,
  CalendarCheck,
  ChartNoAxesCombined,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UserRound,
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
            'hidden border-r border-border bg-surface transition-[width] duration-150 md:sticky md:top-0 md:flex md:h-screen md:flex-col md:justify-between',
            tabletCollapsed ? 'md:w-[72px] lg:w-60' : 'md:w-56 lg:w-60',
          )}
        >
          <div>
            <div className="flex h-16 items-center justify-between border-b border-border-light px-4">
              <Link
                to="/app"
                className="flex items-center gap-2.5 text-[17px] font-bold text-heading"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm bg-primary text-primary-fg">
                  <Brain className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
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

            <nav className="space-y-1 p-3">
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
                          ? 'bg-primary-light text-primary'
                          : 'text-text-secondary hover:bg-surface-muted hover:text-heading',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={cn(
                            'h-[18px] w-[18px] shrink-0',
                            isActive ? 'text-primary' : 'text-text-secondary',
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

          <div className="border-t border-border-light p-3">
            <div
              className={cn(
                'mb-2 flex items-center gap-2.5 rounded-sm px-2.5 py-2',
                tabletCollapsed && 'md:justify-center lg:justify-start',
              )}
              title={user?.email ?? ''}
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary">
                <UserRound className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              </div>
              <span
                className={cn(
                  'truncate text-xs font-medium text-text-secondary',
                  tabletCollapsed && 'md:hidden lg:inline',
                )}
              >
                {user?.email}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-sm px-3 py-2 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-surface-muted hover:text-heading"
            >
              <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span className={cn(tabletCollapsed && 'md:hidden lg:inline')}>Sign out</span>
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
          {/* Mobile Top Bar */}
          <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-4 md:hidden">
            <Link to="/app" className="flex items-center gap-2 font-bold text-heading">
              <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-primary text-primary-fg">
                <Brain className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
              </div>
              <span>Recallr</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="rounded-sm p-2 text-text hover:bg-surface-muted"
            >
              <Menu className="h-5 w-5" strokeWidth={1.8} />
            </button>
          </header>

          {/* Desktop / Tablet Top Bar */}
          <header className="hidden h-16 items-center justify-between border-b border-border bg-surface px-7 lg:px-8 md:flex">
            <p className="text-[13px] font-medium text-text-secondary">
              DSA Revision &amp; Spaced Repetition
            </p>
            <Link
              to="/app/settings"
              className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-text transition-colors hover:bg-surface-muted"
            >
              <UserRound
                className="h-3.5 w-3.5 text-primary"
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span className="max-w-[200px] truncate">{user?.email}</span>
            </Link>
          </header>

          <main
            id="main-content"
            className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 md:px-7 lg:px-8 lg:py-8"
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
          <div className="relative z-10 flex w-64 flex-col justify-between bg-surface p-4 shadow-xl">
            <div>
              <div className="flex items-center justify-between border-b border-border-light pb-3">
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
                            ? 'bg-primary-light text-primary'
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
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-border bg-surface md:hidden"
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
                  isActive ? 'text-primary' : 'text-text-secondary',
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
