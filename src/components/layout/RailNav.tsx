import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { appConfig } from '@/config/env';
import { cn } from '@/lib/utils';
import { filterNavByPermission, isNavItemActive } from './nav-config';

interface RailNavProps {
  pinned: boolean;
  onTogglePin: () => void;
}

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

function initials(name?: string) {
  return (
    name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'AK'
  );
}

export function RailNav({ pinned, onTogglePin }: RailNavProps) {
  const [hovered, setHovered] = useState(false);
  const [focusExpanded, setFocusExpanded] = useState(false);
  const homeLink = useRef<HTMLAnchorElement>(null);
  const expanded = pinned || hovered || focusExpanded;
  const location = useLocation();
  const { user, hasPermission, logout } = useAuth();
  const groups = filterNavByPermission(hasPermission);

  return (
    <aside
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setFocusExpanded(true);
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setFocusExpanded(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !pinned) {
          homeLink.current?.focus();
          setHovered(false);
          setFocusExpanded(false);
        }
      }}
      style={{ width: expanded ? 248 : 68 }}
      className="fixed inset-y-0 left-0 z-40 hidden min-h-0 flex-col border-r border-border bg-card/95 shadow-lg shadow-slate-950/5 backdrop-blur-xl lg:flex"
    >
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-border/70 px-3">
        <Link
          ref={homeLink}
          to="/dashboard"
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg',
            focusRing,
          )}
          aria-label={appConfig.appName}
        >
          <LogoMark className="h-9 w-9" />
        </Link>
        {expanded && (
          <>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold tracking-tight text-foreground">
                {appConfig.appName}
              </p>
              <p className="truncate text-xs text-muted-foreground">Creative workspace</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (pinned) {
                  homeLink.current?.focus();
                  setHovered(false);
                  setFocusExpanded(false);
                }
                onTogglePin();
              }}
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/10 hover:text-foreground',
                focusRing,
              )}
              aria-label={pinned ? 'Lipat navigasi' : 'Sematkan navigasi'}
              aria-pressed={pinned}
              title={pinned ? 'Lipat navigasi' : 'Sematkan navigasi'}
            >
              {pinned ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>
          </>
        )}
      </div>

      <nav
        aria-label="Navigasi utama"
        className={cn(
          'min-h-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-3 py-4',
          !expanded && '[scrollbar-width:none]',
        )}
      >
        {groups.map((group, index) => (
          <div key={group.label}>
            <p
              className={cn(
                'text-xs font-semibold uppercase tracking-wider text-muted-foreground',
                expanded ? 'mb-2 px-2.5' : 'sr-only',
              )}
            >
              {group.label}
            </p>
            {!expanded && index > 0 && (
              <div aria-hidden className="mx-2 mb-3 border-t border-border" />
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(location.pathname, item.to);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      title={!expanded ? item.label : undefined}
                      aria-label={item.label}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex h-10 items-center rounded-lg text-sm font-medium transition-colors',
                        expanded ? 'gap-3 px-2.5' : 'justify-center',
                        active
                          ? 'bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft/80'
                          : 'text-muted-foreground hover:bg-foreground/10 hover:text-foreground',
                        focusRing,
                      )}
                    >
                      {active && (
                        <span
                          aria-hidden
                          className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary"
                        />
                      )}
                      <Icon
                        aria-hidden
                        className={cn('h-5 w-5 shrink-0', active && 'text-primary')}
                      />
                      {expanded && <span className="truncate">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div
        className={cn(
          'shrink-0 border-t border-border bg-card/80',
          expanded ? 'space-y-2 p-3' : 'flex flex-col items-center gap-2 px-2 py-3',
        )}
      >
        <div className={cn('flex items-center', expanded && 'gap-2 px-1')}>
          <ThemeToggle compact className="shrink-0 hover:bg-foreground/10" />
          {expanded && <span className="text-sm text-muted-foreground">Tema tampilan</span>}
        </div>
        <div
          className={cn(
            'flex items-center',
            expanded
              ? 'gap-2 rounded-xl border border-border bg-background/60 p-2'
              : 'flex-col gap-2',
          )}
        >
          <span
            title={!expanded ? user?.name : undefined}
            aria-label={!expanded ? user?.name : undefined}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-soft-foreground"
          >
            {initials(user?.name)}
          </span>
          {expanded && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground" title={user?.name}>
                {user?.name}
              </p>
              <p className="truncate text-xs capitalize text-muted-foreground">{user?.role.name}</p>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className={cn(
              'flex h-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-error-soft hover:text-error-text',
              expanded ? 'w-9' : 'w-11 border border-border bg-background/60',
              focusRing,
            )}
            aria-label="Keluar"
            title="Keluar"
          >
            <LogOut aria-hidden className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
