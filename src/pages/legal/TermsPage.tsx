import { Link } from 'react-router-dom';
import { PublicPageLayout } from '@/components/legal/PublicPageLayout';
import { appConfig } from '@/config/env';

export function TermsPage() {
  return (
    <PublicPageLayout
      title="Syarat & Ketentuan"
      description="Aturan penggunaan layanan Unduh Aset, termasuk akun, kredit, pesanan unduhan, dan lisensi aset."
      updatedAt="18 Desember 2026"
    >
      <section>
        <h2>1. Tentang layanan</h2>
        <p>
          {appConfig.appName} adalah layanan berbasis web yang membantu pengguna mengunduh aset
          digital dari penyedia pihak ketiga menggunakan sistem kredit prabayar. Dengan membuat
          akun atau menggunakan layanan, kamu dianggap telah membaca dan menyetujui syarat ini.
        </p>
      </section>

      <section>
        <h2>2. Akun</h2>
        <ul>
          <li>Kamu wajib memberikan data yang benar saat mendaftar dan menjaga kerahasiaan password.</li>
          <li>Satu akun bersifat pribadi. Aktivitas yang terjadi melalui akunmu menjadi tanggung jawabmu.</li>
          <li>
            Laporkan segera ke{' '}
            <a href={`mailto:${appConfig.supportEmail}`}>{appConfig.supportEmail}</a> jika kamu
            menduga akunmu diakses tanpa izin.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Kredit dan pembayaran</h2>
        <ul>
          <li>Pembelian kredit dilakukan melalui top up QRIS yang tercantum di halaman dompet.</li>
          <li>
            Kredit yang sudah masuk dapat digunakan untuk membayar pesanan unduhan sesuai harga
            yang tampil sebelum pesanan dikonfirmasi.
          </li>
          <li>
            Kredit tidak dapat diuangkan kembali, kecuali diatur lain dalam{' '}
            <Link to="/kebijakan-refund">Kebijakan Refund</Link>.
          </li>
          <li>
            Harga dapat berubah sewaktu-waktu. Perubahan harga tidak memengaruhi pesanan yang sudah
            selesai diproses.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Pesanan dan unduhan</h2>
        <ol>
          <li>Kamu menempelkan tautan aset, lalu sistem menampilkan opsi dan biaya kreditnya.</li>
          <li>Kredit dipotong saat pesanan dibuat.</li>
          <li>
            Status pesanan dan tautan hasil unduhan tersedia di halaman riwayat unduhan. Simpan
            hasil unduhanmu karena masa akses tautan dapat dibatasi.
          </li>
          <li>
            Jika pesanan gagal diproses, kredit dikembalikan sesuai{' '}
            <Link to="/kebijakan-refund">Kebijakan Refund</Link>.
          </li>
        </ol>
      </section>

      <section>
        <h2>5. Lisensi dan penggunaan aset</h2>
        <p>
          Aset yang diunduh berasal dari penyedia pihak ketiga dan tunduk pada lisensi
          masing-masing penyedia. {appConfig.appName} tidak mengalihkan hak cipta atas aset
          tersebut. Kamu bertanggung jawab memastikan penggunaan aset—termasuk untuk keperluan
          komersial—sesuai lisensi penyedia dan peraturan yang berlaku.
        </p>
      </section>

      <section>
        <h2>6. Penggunaan yang dilarang</h2>
        <ul>
          <li>Menggunakan layanan untuk melanggar hak cipta, merek, atau hak pihak lain.</li>
          <li>Mencoba mengakses sistem, data, atau akun lain tanpa izin.</li>
          <li>Menyalahgunakan promo, referral, atau sistem refund dengan itikad tidak baik.</li>
          <li>Mengotomatiskan akses dengan cara yang membebani layanan.</li>
        </ul>
        <p>
          Pelanggaran dapat mengakibatkan penangguhan akun dan pembatalan kredit yang diperoleh
          secara tidak sah.
        </p>
      </section>

      <section>
        <h2>7. Ketersediaan layanan</h2>
        <p>
          Kami berupaya menjaga layanan tetap tersedia, namun tidak menjamin layanan bebas
          gangguan. Pemeliharaan, gangguan penyedia, atau keadaan di luar kendali dapat menunda
          pemrosesan pesanan.
        </p>
      </section>

      <section>
        <h2>8. Batasan tanggung jawab</h2>
        <p>
          Sepanjang diizinkan oleh hukum, tanggung jawab kami atas kerugian yang timbul dari
          penggunaan layanan dibatasi pada nilai kredit yang terlibat dalam transaksi terkait.
          Kami tidak bertanggung jawab atas kerugian tidak langsung, termasuk kehilangan
          keuntungan atau data.
        </p>
      </section>

      <section>
        <h2>9. Perubahan ketentuan</h2>
        <p>
          Ketentuan ini dapat diperbarui. Versi terbaru akan selalu tersedia di halaman ini
          dengan tanggal pembaruan. Penggunaan layanan setelah pembaruan berarti kamu menyetujui
          ketentuan yang berlaku.
        </p>
      </section>

      <section>
        <h2>10. Kontak</h2>
        <p>
          Pertanyaan tentang syarat ini dapat dikirim ke{' '}
          <a href={`mailto:${appConfig.supportEmail}`}>{appConfig.supportEmail}</a> atau melalui{' '}
          <Link to="/bantuan">Pusat Bantuan</Link>.
        </p>
      </section>
    </PublicPageLayout>
  );
}
