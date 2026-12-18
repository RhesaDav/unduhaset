import { Link } from 'react-router-dom';
import { ArrowRight, Mail, MessageCircleQuestion } from 'lucide-react';
import { PublicPageLayout } from '@/components/legal/PublicPageLayout';
import { Button } from '@/components/ui/button';
import { appConfig } from '@/config/env';

const FAQ_GROUPS = [
  {
    title: 'Memulai',
    items: [
      {
        question: 'Apakah saya perlu kartu kredit untuk mendaftar?',
        answer:
          'Tidak. Pendaftaran gratis dan tidak memerlukan kartu kredit. Kamu hanya membeli kredit saat ingin mengunduh aset.',
      },
      {
        question: 'Bagaimana cara mengunduh aset?',
        answer:
          'Masuk ke akunmu, buka menu Unduh aset, tempel tautan aset, lalu klik Cek harga. Pilih opsi yang diinginkan, konfirmasi pesanan, dan pantau hasilnya di Riwayat unduhan.',
      },
    ],
  },
  {
    title: 'Kredit dan pembayaran',
    items: [
      {
        question: 'Bagaimana cara top up saldo?',
        answer:
          'Buka halaman Dompet, pilih nominal top up, lalu pindai QRIS yang tampil dan selesaikan pembayaran. Saldo masuk setelah pembayaran terverifikasi.',
      },
      {
        question: 'Berapa lama kredit berlaku?',
        answer:
          'Kredit tetap tersimpan di dompet akunmu sampai digunakan. Kredit tidak dapat diuangkan kembali kecuali diatur dalam Kebijakan Refund.',
      },
      {
        question: 'Apakah harga bisa berubah?',
        answer:
          'Ya. Harga dapat berubah sewaktu-waktu, tetapi harga yang mengikat adalah harga yang tampil saat kamu mengonfirmasi pesanan.',
      },
    ],
  },
  {
    title: 'Unduhan dan refund',
    items: [
      {
        question: 'Di mana saya melihat hasil unduhan?',
        answer:
          'Semua pesanan dan tautan hasil unduhan ada di halaman Riwayat unduhan. Simpan file hasil unduhanmu karena masa akses tautan dapat dibatasi.',
      },
      {
        question: 'Pesanan saya gagal, apakah kredit kembali?',
        answer:
          'Jika pesanan gagal dan aset tidak dapat diunduh, kredit dikembalikan ke saldo sesuai Kebijakan Refund. Jika belum masuk, kirim ID pesanan ke tim dukungan.',
      },
      {
        question: 'Apakah saya boleh memakai aset untuk proyek klien?',
        answer:
          'Aset berasal dari penyedia pihak ketiga. Periksa lisensi penyedia untuk setiap aset sebelum menggunakannya, termasuk untuk keperluan komersial.',
      },
    ],
  },
  {
    title: 'Akun',
    items: [
      {
        question: 'Saya lupa password, apa yang harus dilakukan?',
        answer:
          'Ikuti langkah di halaman Lupa password. Untuk saat ini, reset dilakukan oleh tim dukungan setelah verifikasi kepemilikan akun.',
      },
      {
        question: 'Bisakah saya menghapus akun?',
        answer:
          'Bisa. Kirim permintaan dari email terdaftar ke alamat dukungan. Data akan dihapus dengan memperhatikan kewajiban hukum dan catatan transaksi.',
      },
    ],
  },
];

export function HelpPage() {
  return (
    <PublicPageLayout
      title="Pusat Bantuan"
      description="Jawaban singkat untuk pertanyaan yang sering diajukan seputar akun, kredit, unduhan, dan refund."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/lupa-password"
          className="group rounded-2xl border border-border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
            <MessageCircleQuestion className="h-5 w-5" />
          </span>
          <h3 className="mt-3 text-base font-semibold not-italic text-foreground">
            Lupa password?
          </h3>
          <p className="mt-1 text-sm no-underline">
            Lihat langkah pemulihan akun yang aman.
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline">
            Buka halaman
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <a
          href={`mailto:${appConfig.supportEmail}?subject=Bantuan%20Unduh%20Aset`}
          className="group rounded-2xl border border-border bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-foreground">
            <Mail className="h-5 w-5" />
          </span>
          <h3 className="mt-3 text-base font-semibold not-italic text-foreground">
            Hubungi dukungan
          </h3>
          <p className="mt-1 text-sm no-underline">
            Sertakan email akun dan ID pesanan agar kami bisa membantu lebih cepat.
          </p>
          <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary no-underline">
            {appConfig.supportEmail}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </a>
      </div>

      {FAQ_GROUPS.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <div className="space-y-3">
            {group.items.map((item) => (
              <details
                key={item.question}
                className="group rounded-xl border border-border bg-card p-4 shadow-xs open:shadow-sm"
              >
                <summary className="cursor-pointer list-none text-sm font-semibold text-foreground marker:hidden [&::-webkit-details-marker]:hidden">
                  <span className="flex items-start justify-between gap-4">
                    {item.question}
                    <span
                      aria-hidden
                      className="mt-0.5 text-lg leading-none text-muted-foreground transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </span>
                </summary>
                <p className="mt-3 text-sm">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      ))}

      <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
        <h2>Masih butuh bantuan?</h2>
        <p>
          Tim dukungan siap membantu. Sertakan email akun, ID pesanan, dan tangkapan layar bila
          ada agar penanganan lebih cepat.
        </p>
        <Button asChild className="mt-4 no-underline">
          <a href={`mailto:${appConfig.supportEmail}`}>Email dukungan</a>
        </Button>
      </section>
    </PublicPageLayout>
  );
}
