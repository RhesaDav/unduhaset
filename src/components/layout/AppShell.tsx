import { Suspense, useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { Sheet } from '@/components/ui/sheet';
import { Skeleton, SkeletonCard } from '@/components/ui/skeleton';
import { ChatWidget } from '@/components/chat/ChatWidget';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { appConfig } from '@/config/env';
import { cn } from '@/lib/utils';
import { RailNav } from './RailNav';
import { TopBar } from './TopBar';
import { MobileTabBar } from './MobileTabBar';
import { CommandPalette } from './CommandPalette';
import { PageTransition } from './PageTransition';
import { filterNavByPermission, isNavItemActive } from './nav-config';

const PINNED_KEY = 'unduhaset-rail-pinned';

export function AppShell() {
  const [pinned, setPinned] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(PINNED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { user, hasPermission, logout } = useAuth();
  const groups = filterNavByPermission(hasPermission);

  useEffect(() => {
    try {
      window.localStorage.setItem(PINNED_KEY, String(pinned));
    } catch {
      /* ignore storage errors */
    }
  }, [pinned]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  return (
    <div className="app-canvas min-h-screen">
      <RailNav pinned={pinned} onTogglePin={() => setPinned((value) => !value)} />

      <div
        className="flex min-h-screen flex-col transition-[padding-left] duration-300 lg:pl-[var(--rail-width)]"
        style={{ ['--rail-width' as string]: pinned ? '248px' : '68px' }}
      >
        <TopBar
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 px-4 pb-24 pt-4 lg:px-6 lg:pb-10 lg:pt-6">
          <div className="mx-auto w-full max-w-7xl">
            <Suspense
              fallback={
                <div className="space-y-4" role="status" aria-label="Memuat halaman">
                  <div className="space-y-3">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-8 w-56" />
                    <Skeleton className="h-4 w-72" />
                  </div>
                  <div className="grid gap-4 lg:grid-cols-3">
                    <SkeletonCard className="lg:col-span-2" />
                    <SkeletonCard />
                  </div>
                </div>
              }
            >
              <PageTransition>
                <Outlet />
              </PageTransition>
            </Suspense>
          </div>
        </main>
      </div>

      <MobileTabBar onOpenMenu={() => setMobileMenuOpen(true)} />
      {!hasPermission('chat:manage') && <ChatWidget />}
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />

      <Sheet
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
        title={appConfig.appName}
        description={`Masuk sebagai ${user?.name ?? 'pengguna'}`}
      >
        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="mb-2 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                {group.label}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(location.pathname, item.to);
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={() => setMobileMenuOpen(false)}
                        className={cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                          active
                            ? 'bg-primary-soft text-primary-soft-foreground'
                            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                        )}
                      >
                        <Icon className="h-4.5 w-4.5" />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/60 p-2">
            <span className="pl-1 text-sm font-medium text-muted-foreground">Tema</span>
            <ThemeToggle compact />
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              void logout();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-error-text transition-colors hover:bg-error-soft"
          >
            <LogOut className="h-4 w-4" />
            Keluar
          </button>
        </div>
      </Sheet>
    </div>
  );
}
