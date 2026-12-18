import { Link } from 'react-router-dom';
import { PublicPageLayout } from '@/components/legal/PublicPageLayout';
import { appConfig } from '@/config/env';

export function RefundPage() {
  return (
    <PublicPageLayout
      title="Kebijakan Refund"
      description="Kapan kredit dikembalikan, bagaimana prosesnya, dan apa saja yang tidak dapat direfund."
      updatedAt="18 Desember 2026"
    >
      <section>
        <h2>1. Prinsip umum</h2>
        <p>
          Kredit pada {appConfig.appName} adalah saldo prabayar untuk membeli unduhan aset.
          Kredit dipotong hanya setelah kamu mengonfirmasi pesanan dengan harga yang sudah
          ditampilkan. Refund diberikan terutama ketika pesanan gagal atau kredit terpotong tanpa
          hasil yang dapat diunduh.
        </p>
      </section>

      <section>
        <h2>2. Kondisi yang dapat direfund</h2>
        <ul>
          <li>
            <strong>Pesanan gagal:</strong> kredit sudah terpotong, tetapi pesanan gagal atau
            dibatalkan oleh sistem dan aset tidak dapat diunduh. Kredit dikembalikan penuh ke
            saldo secara otomatis atau setelah verifikasi.
          </li>
          <li>
            <strong>Top up tidak terproses:</strong> pembayaran QRIS berhasil namun saldo tidak
            masuk. Setelah diverifikasi, saldo ditambahkan atau dana dikembalikan ke metode
            pembayaran asal.
          </li>
          <li>
            <strong>Pembayaran ganda:</strong> seluruh kelebihan pembayaran dikembalikan.
          </li>
          <li>
            <strong>Saldo belum digunakan:</strong> permintaan pengembalian saldo yang belum
            digunakan dapat diajukan ke dukungan dan akan ditinjau sesuai ketentuan yang berlaku.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Kondisi yang tidak dapat direfund</h2>
        <ul>
          <li>Aset sudah berhasil diunduh dan dapat diakses olehmu.</li>
          <li>Kamu berubah pikiran setelah unduhan berhasil atau salah memilih opsi yang sudah dikonfirmasi.</li>
          <li>Akun ditangguhkan karena pelanggaran <Link to="/syarat-ketentuan">Syarat & Ketentuan</Link>.</li>
          <li>Kredit yang diperoleh secara gratis dari promo atau referral, kecuali diatur lain.</li>
        </ul>
      </section>

      <section>
        <h2>4. Cara mengajukan refund</h2>
        <p>
          Kirim email ke{' '}
          <a href={`mailto:${appConfig.supportEmail}`}>{appConfig.supportEmail}</a> dengan subjek
          “Refund” dan sertakan:
        </p>
        <ol>
          <li>Email akun yang digunakan.</li>
          <li>ID pesanan atau bukti pembayaran QRIS.</li>
          <li>Tanggal dan waktu transaksi.</li>
          <li>Tangkapan layar pesan kesalahan atau status pesanan bila ada.</li>
        </ol>
        <p>
          Kami akan memverifikasi laporan dan memberi kabar melalui email. Permintaan yang
          memenuhi syarat diproses maksimal 7 hari kerja setelah verifikasi selesai.
        </p>
      </section>

      <section>
        <h2>5. Bentuk pengembalian</h2>
        <p>
          Untuk pesanan unduhan yang gagal, kredit dikembalikan ke saldo akun. Untuk kegagalan
          top up atau pembayaran ganda, dana dapat dikembalikan ke metode pembayaran asal. Waktu
          pengembalian ke rekening atau e-wallet mengikuti prosedur penyedia pembayaran.
        </p>
      </section>

      <section>
        <h2>6. Perubahan harga</h2>
        <p>
          Perubahan harga yang terjadi setelah pesanan selesai tidak menimbulkan hak refund.
          Harga yang mengikat adalah harga yang tampil saat kamu mengonfirmasi pesanan.
        </p>
      </section>

      <section>
        <h2>7. Kontak</h2>
        <p>
          Butuh bantuan lain? Kunjungi <Link to="/bantuan">Pusat Bantuan</Link> atau email{' '}
          <a href={`mailto:${appConfig.supportEmail}`}>{appConfig.supportEmail}</a>.
        </p>
      </section>
    </PublicPageLayout>
  );
}
