import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { PublicFooter } from '@/components/layout/PublicFooter';

interface PublicPageLayoutProps {
  title: string;
  description?: string;
  updatedAt?: string;
  children: ReactNode;
}

/**
 * Shared chrome for public content pages (legal, help, password recovery):
 * sticky header with brand + back link, readable prose column, and full footer.
 */
export function PublicPageLayout({
  title,
  description,
  updatedAt,
  children,
}: PublicPageLayoutProps) {
  return (
    <div className="app-canvas flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-border/40 glass">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo size="sm" />
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Kembali ke beranda</span>
              <span className="sm:hidden">Beranda</span>
            </Link>
            <ThemeToggle compact />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {title}
          </h1>
          {description && (
            <p className="text-base leading-relaxed text-muted-foreground">{description}</p>
          )}
          {updatedAt && (
            <p className="text-xs text-muted-foreground">Terakhir diperbarui: {updatedAt}</p>
          )}
        </div>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-foreground/90 [&_a]:font-medium [&_a]:text-primary [&_a]:underline-offset-4 hover:[&_a]:underline [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_h3]:text-base [&_h3]:font-semibold [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5 [&_p]:text-muted-foreground [&_section]:space-y-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
          {children}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
