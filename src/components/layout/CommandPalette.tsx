import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { LogOut, Monitor, Moon, Search, Sun } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/components/theme/ThemeProvider';
import { cn } from '@/lib/utils';
import { filterNavByPermission } from './nav-config';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface PaletteItem {
  id: string;
  label: string;
  hint?: string;
  group: string;
  icon: typeof Search;
  run: () => void;
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { hasPermission, logout } = useAuth();
  const { setTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const close = () => onOpenChange(false);

  const items = useMemo<PaletteItem[]>(() => {
    const navItems: PaletteItem[] = filterNavByPermission(hasPermission).flatMap((group) =>
      group.items.map((item) => ({
        id: `nav-${item.to}`,
        label: item.label,
        hint: group.label,
        group: 'Navigasi',
        icon: item.icon,
        run: () => {
          navigate(item.to);
          close();
        },
      })),
    );

    const themeItems: PaletteItem[] = [
      { mode: 'light', label: 'Mode terang', icon: Sun },
      { mode: 'dark', label: 'Mode gelap', icon: Moon },
      { mode: 'system', label: 'Ikuti sistem', icon: Monitor },
    ].map((entry) => ({
      id: `theme-${entry.mode}`,
      label: entry.label,
      group: 'Tampilan',
      icon: entry.icon,
      run: () => {
        setTheme(entry.mode as 'light' | 'dark' | 'system');
        close();
      },
    }));

    const accountItems: PaletteItem[] = [
      {
        id: 'logout',
        label: 'Keluar dari akun',
        group: 'Akun',
        icon: LogOut,
        run: () => {
          close();
          void logout();
        },
      },
    ];

    return [...navItems, ...themeItems, ...accountItems];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPermission, navigate, setTheme]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) => `${item.label} ${item.hint ?? ''}`.toLowerCase().includes(term));
  }, [items, query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (filtered.length ? (index + 1) % filtered.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) =>
        filtered.length ? (index - 1 + filtered.length) % filtered.length : 0,
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      filtered[activeIndex]?.run();
    }
  };

  let lastGroup = '';

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="overlay-anim fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[3px]" />
        <DialogPrimitive.Content className="palette-anim fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-popover shadow-lg">
          <DialogPrimitive.Title className="sr-only">Command palette</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Cari halaman atau jalankan perintah dengan keyboard.
          </DialogPrimitive.Description>

          <div className="flex items-center gap-2.5 border-b border-border px-4">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Cari halaman, aksi, atau tema…"
              className="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              aria-label="Cari perintah"
            />
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.65rem] text-muted-foreground">
              ESC
            </kbd>
          </div>

          <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-2">
            {filtered.length === 0 && (
              <p className="px-3 py-8 text-center text-sm text-muted-foreground">
                Tidak ada hasil untuk “{query}”.
              </p>
            )}
            {filtered.map((item, index) => {
              const Icon = item.icon;
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              const active = index === activeIndex;
              return (
                <div key={item.id}>
                  {showGroup && (
                    <p className="px-2.5 pb-1 pt-2 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      {item.group}
                    </p>
                  )}
                  <button
                    type="button"
                    data-index={index}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={item.run}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                      active
                        ? 'bg-primary-soft text-primary-soft-foreground'
                        : 'text-foreground hover:bg-accent',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1 truncate font-medium">{item.label}</span>
                    {item.hint && (
                      <span className="text-[0.7rem] text-muted-foreground">{item.hint}</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
