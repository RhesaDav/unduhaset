import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowDownToLine,
  ArrowRight,
  Camera,
  Clock,
  Coins,
  Gift,
  Image as ImageIcon,
  Layers,
  Link2,
  Palette,
  QrCode,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  UserPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Button } from '@/components/ui/button';
import { PublicProductPriceList } from '@/components/products/PublicProductPriceList';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { cn } from '@/lib/utils';

interface SourceCard {
  name: string;
  icon: LucideIcon;
  category: string;
  color: string;
}

const SOURCE_CARDS: SourceCard[] = [
  {
    name: 'Freepik',
    icon: Palette,
    category: 'Desain, vektor & ilustrasi',
    color: 'from-sky-500 to-blue-700',
  },
  {
    name: 'Shutterstock',
    icon: Camera,
    category: 'Foto stok & media',
    color: 'from-rose-500 to-red-700',
  },
  {
    name: 'Envato',
    icon: Layers,
    category: 'Template & aset kreatif',
    color: 'from-emerald-500 to-green-700',
  },
  {
    name: 'Adobe Stock',
    icon: Target,
    category: 'Foto, vektor & template',
    color: 'from-orange-500 to-amber-700',
  },
  {
    name: 'Pexels',
    icon: Sun,
    category: 'Foto stok gratis',
    color: 'from-violet-500 to-purple-700',
  },
  {
    name: 'Unsplash',
    icon: ImageIcon,
    category: 'Foto stok gratis',
    color: 'from-pink-500 to-fuchsia-700',
  },
];

const FEATURE_CARDS = [
  {
    icon: Link2,
    title: 'Satu Alur Unduh',
    description:
      'Tempel tautan aset, cek harga, konfirmasi pesanan, lalu unduh. Setiap langkahnya jelas dan bisa dipantau.',
    badge: 'Praktis',
    badgeColor: 'bg-primary-soft text-primary-soft-foreground',
  },
  {
    icon: QrCode,
    title: 'Top Up QRIS',
    description:
      'Isi saldo lewat QRIS kapan pun dibutuhkan. Saldo bertambah setelah pembayaran terverifikasi.',
    badge: 'QRIS',
    badgeColor: 'bg-accent-soft text-accent-foreground',
  },
  {
    icon: Coins,
    title: 'Harga Transparan',
    description:
      'Biaya kredit tampil sebelum pesanan dibuat. Tidak ada biaya tersembunyi atau langganan wajib.',
    badge: 'Jelas',
    badgeColor: 'bg-secondary-soft text-secondary-foreground',
  },
  {
    icon: Gift,
    title: 'Program Referral',
    description:
      'Bagikan kode ajakan ke teman. Bonus kredit diberikan sesuai ketentuan program yang berlaku.',
    badge: 'Opsional',
    badgeColor: 'bg-primary-soft text-primary-soft-foreground',
  },
];

const STATS = [
  { icon: QrCode, value: 'QRIS', label: 'Top up saldo' },
  { icon: Coins, value: 'Kredit', label: 'Harga jelas di awal' },
  { icon: Clock, value: 'Riwayat', label: 'Unduhan tercatat' },
];

const HOW_IT_WORKS = [
  {
    icon: UserPlus,
    step: '01',
    title: 'Daftar & masuk',
    description: 'Buat akun gratis dengan email, tanpa perlu kartu kredit.',
  },
  {
    icon: Wallet,
    step: '02',
    title: 'Isi saldo via QRIS',
    description:
      'Buka halaman Dompet, pilih nominal, lalu pindai QRIS. Saldo masuk setelah pembayaran terverifikasi.',
  },
  {
    icon: Link2,
    step: '03',
    title: 'Tempel tautan aset',
    description:
      'Buka menu Unduh aset, tempel tautan aset, lalu klik Cek harga untuk melihat opsi dan biayanya.',
  },
  {
    icon: ArrowDownToLine,
    step: '04',
    title: 'Konfirmasi & unduh',
    description:
      'Pilih opsi, konfirmasi pesanan, dan pantau tautan hasil unduhan di halaman Riwayat unduhan.',
  },
];

function ScrollCard({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
      className={cn(
        'flex h-80 w-72 shrink-0 flex-col justify-end overflow-hidden rounded-3xl p-6 relative',
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

export function LandingPage() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="app-canvas min-h-screen">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-border/40 glass">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex">
            <a href="#katalog" className="transition-colors hover:text-foreground">
              Sumber aset
            </a>
            <a href="#cara-kerja" className="transition-colors hover:text-foreground">
              Cara kerja
            </a>
            <a href="#fitur" className="transition-colors hover:text-foreground">
              Fitur
            </a>
            <PublicProductPriceList
              id="harga"
              triggerLabel="Harga"
              triggerClassName="h-auto border-0 bg-transparent p-0 text-sm font-medium text-muted-foreground shadow-none hover:bg-transparent hover:text-foreground"
            />
          </nav>
          <div className="flex items-center gap-3">
            <ThemeToggle compact />
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/login">Masuk</Link>
            </Button>
            <Button size="sm" asChild className="rounded-full">
              <Link to="/register">Daftar Gratis</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <motion.span
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm font-medium text-muted-foreground shadow-sm"
            >
              <Sparkles className="h-4 w-4 text-primary" />
              Layanan unduh aset digital dengan sistem kredit
            </motion.span>

            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.2, 0, 0, 1], delay: 0.05 }}
              className="mt-6 text-5xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-6xl lg:text-7xl"
            >
              Unduh aset digital
              <br />
              <span className="text-gradient">tanpa ribet.</span>
            </motion.h1>

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.2, 0, 0, 1], delay: 0.1 }}
              className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl"
            >
              Tempel tautan aset dari penyedia yang kamu pakai, lihat harga dalam kredit, lalu
              unduh. Satu akun, saldo yang bisa diisi lewat QRIS.
            </motion.p>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.2, 0, 0, 1], delay: 0.15 }}
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center"
            >
              <Button size="lg" asChild className="h-12 rounded-full px-8 text-base">
                <Link to="/register">
                  Mulai Sekarang
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="h-12 rounded-full px-8 text-base"
              >
                <a href="#cara-kerja">Lihat cara kerja</a>
              </Button>
            </motion.div>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.2, 0, 0, 1], delay: 0.2 }}
              className="mt-12 flex flex-wrap items-center justify-center gap-6 sm:gap-8"
            >
              {STATS.map((stat) => (
                <div key={stat.label} className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                    <stat.icon className="h-5 w-5" />
                  </span>
                  <div className="text-left">
                    <p className="text-sm font-bold text-foreground sm:text-base">{stat.value}</p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </div>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Source Catalog */}
      <section id="katalog" className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
            className="mb-8"
          >
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Sumber aset yang didukung
            </h2>
            <p className="mt-2 max-w-2xl text-lg text-muted-foreground">
              Satu alur unduh untuk aset dari penyedia yang biasa kamu gunakan.
            </p>
          </motion.div>

          <div className="scrollbar-hide -mx-4 flex gap-4 overflow-x-auto px-4 pb-6 sm:mx-0 sm:px-0">
            {SOURCE_CARDS.map((source) => {
              const Icon = source.icon;
              return (
                <ScrollCard
                  key={source.name}
                  className={cn('bg-gradient-to-br', source.color, 'text-white shadow-lg')}
                >
                  <div
                    aria-hidden
                    className="absolute right-5 top-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20"
                  >
                    <Icon className="h-8 w-8" />
                  </div>
                  <div className="relative z-10">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/75">
                      Sumber aset
                    </p>
                    <h3 className="mt-1.5 text-2xl font-bold">{source.name}</h3>
                    <p className="mt-1 text-sm text-white/85">{source.category}</p>
                    <Button
                      variant="secondary"
                      size="sm"
                      asChild
                      className="mt-4 rounded-full border-0 bg-white/20 text-white hover:bg-white/30"
                    >
                      <Link to="/register">
                        Mulai unduh
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                </ScrollCard>
              );
            })}
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            Nama dan merek penyedia adalah milik pemiliknya masing-masing. Ketersediaan aset serta
            hak penggunaannya mengikuti lisensi dan ketentuan setiap penyedia.
          </p>
        </div>
      </section>

      {/* How it works */}
      <section id="cara-kerja" className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
            className="mx-auto mb-12 max-w-2xl text-center"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Cara kerja
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Dari tautan ke unduhan dalam 4 langkah
            </h2>
            <p className="mt-2 text-lg text-muted-foreground">
              Semua biaya ditampilkan sebelum kamu mengonfirmasi pesanan.
            </p>
          </motion.div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item, index) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.step}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, ease: [0.2, 0, 0, 1], delay: index * 0.08 }}
                  className="relative flex h-full flex-col rounded-3xl border border-border bg-card p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-semibold tracking-widest text-muted-foreground/70">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </motion.div>
              );
            })}
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-3 rounded-2xl border border-border bg-card/70 px-5 py-4 text-sm text-muted-foreground sm:flex-row">
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
              Kredit hanya dipotong setelah kamu mengonfirmasi pesanan dengan harga yang tampil.
            </p>
            <a href="#harga" className="font-semibold text-primary hover:underline">
              Lihat daftar harga
            </a>
          </div>
        </div>
      </section>

      {/* Feature Cards Grid */}
      <section id="fitur" className="bg-muted/30 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
            className="mx-auto mb-12 max-w-2xl text-center"
          >
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Kenapa Unduh Aset?
            </h2>
            <p className="mt-2 text-lg text-muted-foreground">
              Dirancang untuk desainer dan kreator yang butuh proses jelas dan hemat waktu
            </p>
          </motion.div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURE_CARDS.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, ease: [0.2, 0, 0, 1], delay: index * 0.1 }}
                  className="group"
                >
                  <div className="h-full rounded-3xl border border-border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md">
                    <div className="mb-4 flex items-start justify-between">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground transition-transform group-hover:scale-110">
                        <Icon className="h-6 w-6" />
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-3 py-1 text-xs font-semibold',
                          feature.badgeColor,
                        )}
                      >
                        {feature.badge}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">{feature.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-secondary to-accent p-8 text-center text-white sm:p-12"
          >
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent"
            />
            <div className="relative z-10">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Siap memulai?</h2>
              <p className="mx-auto mt-4 max-w-2xl text-lg text-white/90">
                Daftar gratis, isi saldo sesuai kebutuhan, dan unduh aset saat kamu membutuhkannya.
                Tanpa kartu kredit dan tanpa langganan wajib.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Button
                  size="lg"
                  asChild
                  className="h-12 rounded-full bg-white px-8 text-base text-primary hover:bg-white/90"
                >
                  <Link to="/register">
                    Daftar Sekarang
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <PublicProductPriceList
                  triggerLabel="Lihat daftar harga"
                  triggerClassName="h-12 rounded-full border-white/30 bg-white/20 px-8 text-base text-white hover:bg-white/30 hover:text-white"
                  modalDescription="Harga transparan untuk semua produk. Cari dan urutkan sesuai kebutuhan."
                />
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
