import * as React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Brain,
  CalendarCheck,
  LayoutDashboard,
  Layers,
  LogOut,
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
  { to: '/app/roadmaps', label: 'Roadmaps', icon: Layers, end: false },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3, end: false },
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
            'hidden border-r border-border bg-surface md:flex md:flex-col md:justify-between',
            tabletCollapsed ? 'md:w-16 lg:w-60' : 'md:w-56 lg:w-60',
          )}
        >
          <div>
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <Link to="/app" className="flex items-center gap-2 font-bold text-text">
                <Brain className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <span className={cn(tabletCollapsed && 'md:hidden lg:inline')}>Recallr</span>
              </Link>
              <button
                type="button"
                onClick={() => setTabletCollapsed((v) => !v)}
                aria-label={tabletCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden rounded p-1 text-text-muted hover:bg-surface-muted hover:text-text md:inline-flex lg:hidden"
              >
                {tabletCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </div>

            <nav className="space-y-1 p-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary text-primary-fg'
                          : 'text-text-muted hover:bg-surface-muted hover:text-text',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className={cn(tabletCollapsed && 'md:hidden lg:inline')}>
                      {item.label}
                    </span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="border-t border-border p-3">
            <div
              className={cn(
                'mb-2 truncate px-2 text-xs text-text-muted',
                tabletCollapsed && 'md:hidden lg:block',
              )}
              title={user?.email ?? ''}
            >
              {user?.email}
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-text-muted hover:bg-surface-muted hover:text-text"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className={cn(tabletCollapsed && 'md:hidden lg:inline')}>Sign out</span>
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
          {/* Mobile Top Bar */}
          <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-4 md:hidden">
            <Link to="/app" className="flex items-center gap-2 font-bold text-text">
              <Brain className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>Recallr</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="rounded-md p-2 text-text hover:bg-surface-muted"
            >
              <Menu className="h-5 w-5" />
            </button>
          </header>

          {/* Desktop / Tablet Top Bar */}
          <header className="hidden h-14 items-center justify-between border-b border-border bg-surface px-6 md:flex">
            <p className="text-sm font-medium text-text-muted">
              DSA Revision &amp; Roadmap Manager
            </p>
            <div className="flex items-center gap-3 text-sm text-text-muted">
              <span>{user?.email}</span>
            </div>
          </header>

          <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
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
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-64 flex-col justify-between bg-surface p-4 shadow-xl">
            <div>
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="font-bold text-text">Recallr</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="rounded p-1 text-text-muted hover:bg-surface-muted"
                >
                  <X className="h-5 w-5" />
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
                          'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium',
                          isActive
                            ? 'bg-primary text-primary-fg'
                            : 'text-text-muted hover:bg-surface-muted hover:text-text',
                        )
                      }
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-text-muted hover:bg-surface-muted hover:text-text"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (4 primary destinations) */}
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
                  'flex flex-col items-center justify-center gap-1 py-2 text-xs font-medium',
                  isActive ? 'text-primary' : 'text-text-muted',
                )
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
