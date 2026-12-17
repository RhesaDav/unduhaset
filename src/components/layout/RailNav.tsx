import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { appConfig } from '@/config/env';
import { cn } from '@/lib/utils';
import { filterNavByPermission } from './nav-config';

interface RailNavProps {
  pinned: boolean;
  onTogglePin: () => void;
}

function initials(name?: string) {
  if (!name) return 'AK';
  return name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function RailNav({ pinned, onTogglePin }: RailNavProps) {
  const [hovered, setHovered] = useState(false);
  const expanded = pinned || hovered;
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { user, hasPermission, logout } = useAuth();
  const groups = filterNavByPermission(hasPermission);

  useEffect(() => {
    if (!hovered) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHovered(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hovered]);

  return (
    <aside
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ width: expanded ? 248 : 68 }}
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border/70 bg-card/85 backdrop-blur-xl lg:flex',
        !pinned && 'shadow-lg shadow-slate-950/5',
      )}
    >
      <div className="flex h-16 items-center gap-3 overflow-hidden px-4">
        <Link
          to="/dashboard"
          className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-sm shadow-primary/20"
          aria-label={appConfig.appName}
        >
          <img src="/logo-icon.jpg" alt={appConfig.appName} className="h-full w-full object-cover" />
        </Link>
        <div
          className={cn(
            'min-w-0 flex-1 transition-opacity duration-200',
            expanded ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        >
          <p className="truncate text-sm font-bold tracking-tight text-foreground">
            {appConfig.appName}
          </p>
          <p className="truncate text-[0.65rem] uppercase tracking-wider text-muted-foreground">
            Creative workspace
          </p>
        </div>
        {expanded && (
          <button
            type="button"
            onClick={onTogglePin}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label={pinned ? 'Lipat navigasi' : 'Sematkan navigasi'}
          >
            {pinned ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <nav
        aria-label="Navigasi utama"
        className="flex-1 space-y-6 overflow-y-auto overflow-x-hidden px-3 py-4"
      >
        {groups.map((group) => (
          <div key={group.label}>
            <p
              className={cn(
                'mb-2 px-2.5 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80 transition-opacity duration-200',
                expanded ? 'opacity-100' : 'opacity-0',
              )}
            >
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      title={!expanded ? item.label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative flex h-10 items-center gap-3 rounded-lg px-2.5 text-sm font-medium transition-colors',
                        active
                          ? 'text-primary'
                          : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground',
                        !expanded && 'justify-center px-0',
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId={reduceMotion ? undefined : 'rail-active'}
                          className="absolute inset-0 rounded-lg bg-primary-soft overflow-visible"
                          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        />
                      )}
                      <Icon
                        className={cn(
                          'relative h-4.5 w-4.5 shrink-0',
                          active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground',
                        )}
                      />
                      <span
                        className={cn(
                          'relative whitespace-nowrap transition-opacity duration-200',
                          expanded ? 'opacity-100' : 'hidden',
                        )}
                      >
                        {item.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-2 border-t border-border/70 p-3">
        <div
          className={cn(
            'flex items-center gap-2 rounded-lg px-1 py-1',
            !expanded && 'flex-col',
          )}
        >
          <ThemeToggle compact={!expanded} />
          <span
            className={cn(
              'flex-1 text-xs font-medium text-muted-foreground transition-opacity duration-200',
              expanded ? 'opacity-100' : 'hidden',
            )}
          >
            Tema tampilan
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-background/60 p-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-soft-foreground">
            {initials(user?.name)}
          </span>
          <span
            className={cn(
              'min-w-0 flex-1 transition-opacity duration-200',
              expanded ? 'opacity-100' : 'hidden',
            )}
          >
            <span className="block truncate text-xs font-semibold text-foreground">
              {user?.name}
            </span>
            <span className="block truncate text-[0.65rem] capitalize text-muted-foreground">
              {user?.role.name}
            </span>
          </span>
          <button
            type="button"
            onClick={logout}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-error-soft hover:text-error-text"
            aria-label="Keluar"
            title="Keluar"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
