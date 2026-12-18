import { Link } from 'react-router-dom';
import { PublicPageLayout } from '@/components/legal/PublicPageLayout';
import { appConfig } from '@/config/env';

export function PrivacyPage() {
  return (
    <PublicPageLayout
      title="Kebijakan Privasi"
      description="Data apa yang kami kumpulkan, bagaimana data digunakan dan dilindungi, serta hak kamu atas data tersebut."
      updatedAt="18 Desember 2026"
    >
      <section>
        <h2>1. Data yang kami kumpulkan</h2>
        <ul>
          <li>
            <strong>Data akun:</strong> nama, alamat email, dan password yang disimpan dalam bentuk
            hash.
          </li>
          <li>
            <strong>Data transaksi:</strong> riwayat top up, riwayat unduhan, saldo kredit, dan
            penggunaan promo atau referral.
          </li>
          <li>
            <strong>Data pembayaran:</strong> informasi pembayaran QRIS yang diperlukan untuk
            memverifikasi top up. Kami tidak menyimpan nomor kartu atau PIN perbankan.
          </li>
          <li>
            <strong>Data teknis:</strong> alamat IP, jenis perangkat/browser, dan log aktivitas
            yang diperlukan untuk keamanan dan pemecahan masalah.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Cara kami menggunakan data</h2>
        <ul>
          <li>Membuat dan mengelola akun serta memproses login.</li>
          <li>Memproses top up, pesanan unduhan, refund, dan program referral.</li>
          <li>Mengirim notifikasi terkait layanan, seperti status pesanan atau perubahan saldo.</li>
          <li>Mencegah penipuan, penyalahgunaan, dan menjaga keamanan layanan.</li>
          <li>Memenuhi kewajiban hukum yang berlaku.</li>
        </ul>
      </section>

      <section>
        <h2>3. Berbagi data dengan pihak ketiga</h2>
        <p>Kami tidak menjual data pribadimu. Data hanya dibagikan sebatas diperlukan kepada:</p>
        <ul>
          <li>Penyedia layanan pembayaran QRIS untuk memproses top up.</li>
          <li>Penyedia aset pihak ketiga untuk memenuhi pesanan unduhanmu.</li>
          <li>Penyedia infrastruktur (hosting, basis data) yang terikat kewajiban kerahasiaan.</li>
          <li>Aparat penegak hukum jika diwajibkan oleh peraturan perundang-undangan.</li>
        </ul>
      </section>

      <section>
        <h2>4. Penyimpanan dan keamanan</h2>
        <p>
          Data disimpan selama akunmu aktif atau selama diperlukan untuk tujuan di atas dan
          kewajiban hukum. Kami menerapkan langkah teknis dan organisasi yang wajar—termasuk
          enkripsi password, pembatasan akses, dan pencatatan aktivitas—untuk melindungi data.
        </p>
      </section>

      <section>
        <h2>5. Cookie dan penyimpanan lokal</h2>
        <p>
          Kami menggunakan penyimpanan lokal browser untuk preferensi tema, kode referral, dan
          sesi login. Kami tidak menggunakan cookie iklan pihak ketiga.
        </p>
      </section>

      <section>
        <h2>6. Hak kamu</h2>
        <ul>
          <li>Meminta akses dan salinan data pribadimu.</li>
          <li>Memperbaiki data yang tidak akurat.</li>
          <li>Meminta penghapusan akun dan data, dengan memperhatikan kewajiban hukum dan catatan transaksi.</li>
          <li>Menarik persetujuan untuk komunikasi non-layanan.</li>
        </ul>
        <p>
          Ajukan permintaan melalui{' '}
          <a href={`mailto:${appConfig.supportEmail}`}>{appConfig.supportEmail}</a>. Kami akan
          memverifikasi identitas sebelum memproses permintaan.
        </p>
      </section>

      <section>
        <h2>7. Anak di bawah umur</h2>
        <p>
          Layanan ini tidak ditujukan untuk anak di bawah 18 tahun. Jika kami mengetahui adanya
          data anak tanpa persetujuan orang tua atau wali, data tersebut akan kami hapus.
        </p>
      </section>

      <section>
        <h2>8. Perubahan kebijakan</h2>
        <p>
          Kebijakan ini dapat diperbarui sewaktu-waktu. Perubahan material akan diumumkan melalui
          halaman ini atau notifikasi dalam aplikasi. Lihat juga{' '}
          <Link to="/syarat-ketentuan">Syarat & Ketentuan</Link> dan{' '}
          <Link to="/kebijakan-refund">Kebijakan Refund</Link>.
        </p>
      </section>

      <section>
        <h2>9. Kontak</h2>
        <p>
          Pertanyaan atau keluhan terkait privasi dapat dikirim ke{' '}
          <a href={`mailto:${appConfig.supportEmail}`}>{appConfig.supportEmail}</a>.
        </p>
      </section>
    </PublicPageLayout>
  );
}
