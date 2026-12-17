import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Check, Sparkles } from 'lucide-react';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { appConfig } from '@/config/env';

interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

const HIGHLIGHTS = [
  'Marketplace aset digital #1 di Indonesia',
  'Top up kredit QRIS 24/7 otomatis',
  'Ribuan aset dari Freepik, Shutterstock, Envato',
];

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#1e1b4b] p-12 text-white lg:flex lg:flex-col">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(80rem_50rem_at_20%_-10%,rgba(99,102,241,0.55),transparent_60%),radial-gradient(60rem_40rem_at_110%_110%,rgba(168,85,247,0.4),transparent_55%)]"
        />
        <motion.div
          aria-hidden
          animate={reduceMotion ? undefined : { x: [0, 40, 0], y: [0, -30, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -left-24 top-1/3 h-80 w-80 rounded-full bg-indigo-400/30 blur-3xl"
        />
        <motion.div
          aria-hidden
          animate={reduceMotion ? undefined : { x: [0, -30, 0], y: [0, 40, 0] }}
          transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-fuchsia-400/25 blur-3xl"
        />

        <Link to="/" className="relative flex w-fit items-center gap-2.5 transition-opacity hover:opacity-90">
          <img
            src="/logo-icon.jpg"
            alt={appConfig.appName}
            className="h-10 w-10 rounded-xl object-cover shadow-sm"
          />
          <span className="text-lg font-bold tracking-tight">{appConfig.appName}</span>
        </Link>

        <div className="relative mt-auto max-w-md space-y-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" />
            Marketplace aset digital
          </span>
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Temukan aset digital tanpa batas.
          </h2>
          <p className="text-sm leading-relaxed text-indigo-100/80">
            Ribuan aset berkualitas dari penyedia terbaik. Satu akun, semua kebutuhan desainmu.
          </p>
          <ul className="space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-3 text-sm text-indigo-50/90">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15">
                  <Check className="h-3.5 w-3.5" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative mt-12 text-xs text-indigo-200/60">
          © {new Date().getFullYear()} {appConfig.appName}
        </p>
      </aside>

      <main className="relative flex min-h-screen flex-col">
        <div className="flex items-center justify-between p-5 lg:p-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-bold tracking-tight text-foreground lg:hidden"
          >
            <img
              src="/logo-icon.jpg"
              alt={appConfig.appName}
              className="h-8 w-8 rounded-lg object-cover"
            />
            {appConfig.appName}
          </Link>
          <Link
            to="/"
            className="hidden items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground lg:inline-flex"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke beranda
          </Link>
          <ThemeToggle compact />
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-16 pt-4 sm:px-8">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
            className="w-full max-w-sm space-y-7"
          >
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
              <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
            </div>

            {children}

            {footer && <div className="text-center text-sm text-muted-foreground">{footer}</div>}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
