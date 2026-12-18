import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, LifeBuoy } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { Button } from '@/components/ui/button';
import { PublicFooter } from '@/components/layout/PublicFooter';

export function NotFoundPage() {
  return (
    <div className="app-canvas flex min-h-screen flex-col">
      <header className="border-b border-border/40 glass">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo size="sm" />
          <ThemeToggle compact />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
        <p className="text-7xl font-bold tracking-tight text-gradient sm:text-8xl">404</p>
        <span className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
          <Compass className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Halaman tidak ditemukan
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Alamat yang kamu buka mungkin salah ketik, sudah dipindahkan, atau tidak lagi tersedia.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg" className="rounded-full">
            <Link to="/">
              <ArrowLeft className="h-4 w-4" />
              Kembali ke beranda
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full">
            <Link to="/bantuan">
              <LifeBuoy className="h-4 w-4" />
              Pusat bantuan
            </Link>
          </Button>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
