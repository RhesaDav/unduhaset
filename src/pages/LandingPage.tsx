import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Coins, Download, Gift, QrCode, Sparkles, Star, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicProductPriceList } from '@/components/products/PublicProductPriceList';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { appConfig } from '@/config/env';
import { cn } from '@/lib/utils';

const SOURCE_CARDS = [
  {
    name: 'Freepik',
    icon: '🎨',
    count: '10M+',
    color: 'from-blue-400 to-blue-600',
  },
  {
    name: 'Shutterstock',
    icon: '📸',
    count: '400M+',
    color: 'from-red-400 to-red-600',
  },
  {
    name: 'Envato',
    icon: '✨',
    count: '50M+',
    color: 'from-green-400 to-green-600',
  },
  {
    name: 'Adobe Stock',
    icon: '🎯',
    count: '300M+',
    color: 'from-orange-400 to-orange-600',
  },
  {
    name: 'Pexels',
    icon: '🌅',
    count: '3M+',
    color: 'from-purple-400 to-purple-600',
  },
  {
    name: 'Unsplash',
    icon: '🏞️',
    count: '5M+',
    color: 'from-pink-400 to-pink-600',
  },
];

const FEATURE_CARDS = [
  {
    icon: Download,
    title: 'Unduh Instan',
    description:
      'Aset langsung tersedia detik setelah pesanan diproses. Tidak perlu menunggu berlama-lama.',
    badge: 'Populer',
    badgeColor: 'bg-primary-soft text-primary-soft-foreground',
  },
  {
    icon: QrCode,
    title: 'Top Up QRIS',
    description:
      'Isi saldo 24/7 dengan QRIS. Saldo masuk otomatis setelah pembayaran diverifikasi.',
    badge: 'Otomatis',
    badgeColor: 'bg-accent-soft text-accent-foreground',
  },
  {
    icon: Coins,
    title: 'Harga Transparan',
    description: 'Semua produk dalam kredit. Tidak ada biaya tersembunyi atau langganan wajib.',
    badge: 'Jelas',
    badgeColor: 'bg-secondary-soft text-secondary-foreground',
  },
  {
    icon: Gift,
    title: 'Program Referral',
    description: 'Undang teman dan dapatkan kredit bonus untuk setiap pendaftaran yang berhasil.',
    badge: 'Bonus',
    badgeColor: 'bg-primary-soft text-primary-soft-foreground',
  },
];

const STATS = [
  { icon: Download, value: '1M+', label: 'Unduhan' },
  { icon: Clock, value: '24/7', label: 'Tersedia' },
  { icon: Star, value: '4.9', label: 'Rating' },
];

function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" aria-label={appConfig.appName} className={className}>
      <span className="flex items-center gap-2 font-bold tracking-tight">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary text-white shadow-lg shadow-primary/30">
          <Download className="h-5 w-5" />
        </span>
        <span className="text-xl">{appConfig.appName}</span>
      </span>
    </Link>
  );
}

function ScrollCard({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
      className={cn(
        'flex-shrink-0 w-72 h-96 rounded-3xl p-6 flex flex-col justify-end relative overflow-hidden',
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
          <Logo className="text-foreground" />
          <nav className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex">
            <a href="#katalog" className="transition-colors hover:text-foreground">
              Katalog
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
      <section className="relative overflow-hidden py-20 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center max-w-3xl mx-auto">
            <motion.span
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm font-medium text-muted-foreground shadow-sm"
            >
              <Sparkles className="h-4 w-4 text-primary" />
              Marketplace aset digital #1 di Indonesia
            </motion.span>

            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.2, 0, 0, 1], delay: 0.05 }}
              className="mt-6 text-5xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-6xl lg:text-7xl"
            >
              Temukan aset digital
              <br />
              <span className="text-gradient">tanpa batas.</span>
            </motion.h1>

            <motion.p
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.2, 0, 0, 1], delay: 0.1 }}
              className="mt-6 text-lg leading-relaxed text-muted-foreground sm:text-xl"
            >
              Ribuan aset berkualitas dari Freepik, Shutterstock, Envato, dan lebih banyak lagi.
              Satu akun, semua kebutuhan desainmu.
            </motion.p>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.2, 0, 0, 1], delay: 0.15 }}
              className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center"
            >
              <Button size="lg" asChild className="rounded-full text-base h-12 px-8">
                <Link to="/register">
                  Mulai Sekarang
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="rounded-full text-base h-12 px-8"
              >
                <Link to="#katalog">Lihat Katalog</Link>
              </Button>
            </motion.div>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.2, 0, 0, 1], delay: 0.2 }}
              className="mt-12 flex items-center justify-center gap-8"
            >
              {STATS.map((stat) => (
                <div key={stat.label} className="flex items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                    <stat.icon className="h-5 w-5" />
                  </span>
                  <div className="text-left">
                    <p className="text-lg font-bold text-foreground">{stat.value}</p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </div>
                </div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Horizontal Scroll Cards - Source Catalog */}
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
              Katalog Premium
            </h2>
            <p className="mt-2 text-lg text-muted-foreground">
              Akses ribuan aset dari penyedia terbaik di dunia
            </p>
          </motion.div>

          <div className="flex gap-4 overflow-x-auto pb-6 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide">
            {SOURCE_CARDS.map((source) => (
              <ScrollCard
                key={source.name}
                className={cn('bg-gradient-to-br', source.color, 'text-white shadow-lg')}
              >
                <div className="absolute top-6 right-6 text-6xl opacity-50">{source.icon}</div>
                <div className="relative z-10">
                  <h3 className="text-2xl font-bold">{source.name}</h3>
                  <p className="mt-1 text-white/80">{source.count} aset</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    asChild
                    className="mt-4 bg-white/20 hover:bg-white/30 text-white border-0 rounded-full"
                  >
                    <Link to="/register">
                      Jelajahi
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Link>
                  </Button>
                </div>
              </ScrollCard>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Cards Grid */}
      <section id="fitur" className="py-16 sm:py-24 bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
            className="mb-12 text-center max-w-2xl mx-auto"
          >
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Kenapa Unduh Aset?
            </h2>
            <p className="mt-2 text-lg text-muted-foreground">
              Dirancang untuk desainer modern yang butuh cepat dan hemat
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
                  <div className="h-full rounded-3xl border border-border bg-card p-6 shadow-sm transition-all hover:shadow-md hover:-translate-y-1">
                    <div className="flex items-start justify-between mb-4">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground transition-transform group-hover:scale-110">
                        <Icon className="h-6 w-6" />
                      </span>
                      <span
                        className={cn(
                          'text-xs font-semibold px-3 py-1 rounded-full',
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
            className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-secondary to-accent p-8 sm:p-12 text-center text-white"
          >
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent"
            />
            <div className="relative z-10">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Siap memulai?</h2>
              <p className="mt-4 text-lg text-white/90 max-w-2xl mx-auto">
                Daftar gratis dan dapatkan kredit bonus untuk memulai. Tidak perlu kartu kredit,
                tidak ada langganan wajib.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Button
                  size="lg"
                  asChild
                  className="rounded-full text-base h-12 px-8 bg-white text-primary hover:bg-white/90"
                >
                  <Link to="/register">
                    Daftar Sekarang
                    <ArrowRight className="h-4 w-4 ml-2" />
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

      {/* Footer */}
      <footer className="border-t border-border/40 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col items-center gap-4 text-center text-sm text-muted-foreground">
            <Logo className="text-foreground" />
            <p>
              © {new Date().getFullYear()} {appConfig.appName}. Semua hak dilindungi.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
