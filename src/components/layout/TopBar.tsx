import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ChevronRight,
  Coins,
  LogOut,
  Monitor,
  Moon,
  Search,
  Sun,
  UserRound,
} from 'lucide-react';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { LogoMark } from '@/components/brand/Logo';
import { useTheme, type ThemeMode } from '@/components/theme/ThemeProvider';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import type { ApiResponse, WalletData } from '@/types/api';
import { appConfig } from '@/config/env';
import { cn } from '@/lib/utils';
import { getRouteMeta } from './nav-config';

interface TopBarProps {
  onOpenPalette: () => void;
  onOpenMobileMenu: () => void;
}

const THEME_OPTIONS: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
  { mode: 'light', label: 'Terang', icon: Sun },
  { mode: 'dark', label: 'Gelap', icon: Moon },
  { mode: 'system', label: 'Sistem', icon: Monitor },
];

export function TopBar({ onOpenPalette, onOpenMobileMenu }: TopBarProps) {
  const location = useLocation();
  const { user, logout, hasPermission } = useAuth();
  const { theme, setTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const canReadWallet = hasPermission('wallet:read');
  const walletQuery = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await api.get<ApiResponse<WalletData>>('/wallet/me')).data.data,
    enabled: canReadWallet,
    staleTime: 30_000,
  });

  const current = getRouteMeta(location.pathname);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 px-3 sm:h-20 sm:gap-3 sm:px-4 lg:px-6">
      <div className="pointer-events-none absolute inset-0 -z-10 glass border-b border-border/40" />

      <button
        type="button"
        onClick={onOpenMobileMenu}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-border bg-card shadow-sm lg:hidden"
        aria-label="Buka menu"
      >
        <LogoMark className="h-9 w-9" />
      </button>

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
        <Link
          to="/dashboard"
          className="hidden shrink-0 text-muted-foreground transition-colors hover:text-foreground sm:inline"
        >
          {appConfig.appName}
        </Link>
        <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/60 sm:inline" />
        <span className="truncate font-semibold text-foreground">
          {current?.title ?? 'Dashboard'}
        </span>
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
        {canReadWallet && (
          <Link
            to="/wallet"
            title="Buka dompet kredit"
            aria-label={`Saldo ${walletQuery.data?.balance.toLocaleString('id-ID') ?? 'sedang dimuat'} kredit. Buka dompet`}
            className="flex h-10 shrink-0 items-center gap-1 rounded-2xl border border-primary/30 bg-gradient-to-r from-primary-soft to-secondary-soft px-2 text-sm font-semibold tabular-nums text-primary-soft-foreground shadow-sm transition-all hover:shadow-md sm:gap-2 sm:px-3"
          >
            <Coins className="h-4 w-4 shrink-0" />
            <span>{walletQuery.data?.balance.toLocaleString('id-ID') ?? '…'}</span>
            <span className="hidden sm:inline">kredit</span>
            <span className="sm:hidden">k</span>
          </Link>
        )}
        <button
          type="button"
          onClick={onOpenPalette}
          className="group flex h-10 items-center gap-2 rounded-2xl border border-border bg-card px-3 text-sm text-muted-foreground shadow-sm transition-colors hover:border-input hover:text-foreground sm:w-60"
          aria-label="Cari atau jalankan perintah"
        >
          <Search className="h-4 w-4" />
          <span className="hidden flex-1 text-left sm:inline">Cari…</span>
          <kbd className="hidden rounded-lg border border-border bg-muted px-2 py-1 font-mono text-[0.65rem] font-medium text-muted-foreground sm:inline">
            ⌘K
          </kbd>
        </button>

        <div className="hidden min-[420px]:block">
          <ThemeToggle compact />
        </div>

        <NotificationBell />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="flex h-10 items-center gap-2 rounded-full border border-border bg-card px-1 text-sm shadow-sm transition-colors hover:border-input md:pr-3"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-[0.7rem] font-bold text-white">
              {(user?.name ?? 'AK')
                .split(' ')
                .slice(0, 2)
                .map((part) => part[0]?.toUpperCase() ?? '')
                .join('')}
            </span>
            <span className="hidden max-w-28 truncate font-medium text-foreground md:inline">
              {user?.name?.split(' ')[0]}
            </span>
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                role="menu"
                initial={reduceMotion ? false : { opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                className="absolute right-0 top-11 z-50 w-64 origin-top-right overflow-hidden rounded-xl border border-border bg-popover p-1.5 shadow-lg"
              >
                <div className="flex items-center gap-2.5 rounded-lg px-2.5 py-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-primary-soft-foreground">
                    <UserRound className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{user?.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                  </div>
                </div>

                <div className="my-1 h-px bg-border" />
                <p className="px-2.5 pb-1 pt-1 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
                  Tema
                </p>
                <div className="grid grid-cols-3 gap-1 px-1 pb-1">
                  {THEME_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const active = theme === option.mode;
                    return (
                      <button
                        key={option.mode}
                        type="button"
                        onClick={() => setTheme(option.mode)}
                        className={cn(
                          'flex flex-col items-center gap-1 rounded-md px-1 py-2 text-[0.7rem] font-medium transition-colors',
                          active
                            ? 'bg-primary-soft text-primary-soft-foreground'
                            : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                        )}
                        aria-pressed={active}
                      >
                        <Icon className="h-4 w-4" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                <div className="my-1 h-px bg-border" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={logout}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-error-text transition-colors hover:bg-error-soft"
                >
                  <LogOut className="h-4 w-4" />
                  Keluar
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
