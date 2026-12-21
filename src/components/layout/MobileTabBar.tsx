import { Link, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { isNavItemActive, MOBILE_TAB_ITEMS } from './nav-config';

interface MobileTabBarProps {
  onOpenMenu: () => void;
}

export function MobileTabBar({ onOpenMenu }: MobileTabBarProps) {
  const location = useLocation();
  const { hasPermission } = useAuth();
  const items = MOBILE_TAB_ITEMS.filter(
    (item) =>
      !item.permission ||
      (Array.isArray(item.permission)
        ? item.permission.some((perm) => hasPermission(perm))
        : hasPermission(item.permission)),
  );

  return (
    <nav
      aria-label="Navigasi bawah"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 glass pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2 py-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(location.pathname, item.to);
          return (
            <li key={item.to} className="flex-1">
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[0.65rem] font-medium transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-full items-center justify-center rounded-lg transition-colors',
                    active && 'bg-primary-soft',
                  )}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
        <li className="flex-1">
          <button
            type="button"
            onClick={onOpenMenu}
            className="flex w-full flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[0.65rem] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="flex h-8 w-full items-center justify-center rounded-lg">
              <Menu className="h-4.5 w-4.5" />
            </span>
            Menu
          </button>
        </li>
      </ul>
    </nav>
  );
}
