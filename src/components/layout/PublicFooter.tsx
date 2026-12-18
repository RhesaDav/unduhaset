import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { appConfig } from '@/config/env';

const FOOTER_COLUMNS = [
  {
    title: 'Produk',
    links: [
      { label: 'Katalog sumber', to: '/#katalog' },
      { label: 'Cara kerja', to: '/#cara-kerja' },
      { label: 'Fitur', to: '/#fitur' },
      { label: 'Daftar harga', to: '/#harga' },
    ],
  },
  {
    title: 'Bantuan',
    links: [
      { label: 'Pusat bantuan', to: '/bantuan' },
      { label: 'Lupa password', to: '/lupa-password' },
      { label: 'Masuk', to: '/login' },
      { label: 'Daftar gratis', to: '/register' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { label: 'Syarat & Ketentuan', to: '/syarat-ketentuan' },
      { label: 'Kebijakan Privasi', to: '/kebijakan-privasi' },
      { label: 'Kebijakan Refund', to: '/kebijakan-refund' },
    ],
  },
];

export function PublicFooter() {
  return (
    <footer className="border-t border-border/60 bg-card/40">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="max-w-xs space-y-4">
            <Logo size="sm" />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Layanan unduh aset digital dengan sistem kredit. Tempel tautan, cek harga, top up
              via QRIS, lalu unduh dari satu akun.
            </p>
            <a
              href={`mailto:${appConfig.supportEmail}`}
              className="inline-flex items-center gap-2 text-sm font-medium text-foreground transition-colors hover:text-primary"
            >
              <Mail className="h-4 w-4 text-primary" />
              {appConfig.supportEmail}
            </a>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {column.title}
              </p>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {appConfig.appName}. Semua hak dilindungi.
          </p>
          <p>
            Aset berasal dari penyedia pihak ketiga. Pengguna bertanggung jawab mematuhi lisensi
            masing-masing aset.
          </p>
        </div>
      </div>
    </footer>
  );
}
