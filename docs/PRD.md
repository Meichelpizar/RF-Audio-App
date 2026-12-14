# Product Requirement Document (PRD)
**Nama Produk:** Sistem Booking & Reservasi Online RF Audio  
**Versi:** 1.0  
**Tanggal:** 25 Oktober 2026  
**Status:** Draft / Review  

---

## 1. Pendahuluan & Gambaran Umum
RF Audio adalah penyedia jasa penyewaan *sound system*. PRD ini dirancang sebagai acuan pengembangan sistem booking dan reservasi berbasis web untuk mempermudah operasional bisnis, meminimalisir kesalahan manual, serta memberikan analisis pendapatan secara sistematis.

---

## 2. Tujuan & Masalah Bisnis

### 2.1 Masalah Bisnis
* **Risiko *Double Booking*:** Penjadwalan manual memicu bentrok jadwal persewaan peralatan pada tanggal yang sama.
* **Pencatatan Berkelanjutan & Terpisah:** Data transaksi dan stok peralatan kurang terpusat, menyulitkan pelacakan status unit.
* **Analisis Pendapatan Terbatas:** Owner/Admin kesulitan memantau tren pendapatan bulanan dan performa persewaan secara *real-time*.

### 2.2 Tujuan Pengembangan
* Menghindari kejadian *double booking* melalui validasi sistem otomatis.
* Mempermudah pelanggan melakukan pemesanan katalog peralatan dan layanan secara *online*.
* Memusatkan pengelolaan data unit peralatan, jadwal, dan transaksi keuangan bagi Admin.
* Menyediakan dashboard analitik pendapatan bulanan beserta rekomendasi strategi bisnis untuk Owner/Admin.

---

## 3. Pengguna & Hak Akses (User Persona & Access Control)

| Peran (Role) | Deskripsi | Hak Akses (*Permissions*) | Pembatasan (*Restrictions*) |
| :--- | :--- | :--- | :--- |
| **Pelanggan** | Pengguna akhir yang ingin menyewa *sound system* | • Mendaftar & Login via Google<br>• Mengelola profil diri<br>• Melihat katalog peralatan<br>• Memperbarui profil diri<br>• Membuat pengajuan *booking* dan melanjutkan konfirmasi melalui WhatsApp<br>• Melihat status pemesanan sendiri | • Tidak dapat mengubah data peralatan<br>• Tidak dapat melihat data transaksi pelanggan lain<br>• Tidak dapat mengakses laporan & dashboard analitik |
| **Admin / Owner** | Pengelola operasional dan pemilik bisnis RF Audio | • Melihat daftar akun dan profil pelanggan<br>• CRUD data peralatan termasuk upload gambar<br>• Mengonfirmasi *booking* & mengatur jadwal<br>• Mencatat & mengelola transaksi<br>• Memantau laporan harian/bulanan<br>• Mengakses dashboard analitik & rekomendasi | • Dilarang memalsukan data transaksi/catatan keuangan (*System Guardrail*) |

---

## 4. Struktur Data & Model Relasi

### 4.1 Entitas Data

1. **Pengguna**
   * `id`: Unique Identifier
   * `nama`: Teks
   * `email`: Teks (Wajib, Unik)
   * `peran`: Pilihan (`Pelanggan`, `Admin`)
   * `aktif`: Boolean (`Ya`/`Tidak`)
   * `no_hp`: Teks
   * `foto`: Link / URL
   * `pengguna_ref`: Relasi ke Pengguna
   * `alamat`: Teks Panjang
   * `catatan`: Teks Panjang

2. **Peralatan**
   * `id`: Unique Identifier
   * `nama`: Teks (Wajib)
   * `kategori`: Teks
   * `deskripsi`: Teks Panjang
   * `harga_sewa_per_hari`: Uang (> 0)
   * `gambar`: Link / URL
   * `status_ketersediaan`: Pilihan (`Tersedia`, `Disewa`)

3. **Data Layanan (Opsional / Legacy)**
   * `id`: Unique Identifier
   * Data layanan tetap tersedia pada skema lama untuk kebutuhan pengembangan berikutnya, tetapi tidak ditampilkan sebagai bagian Landing Page revisi ini.
   * `nama_layanan`: Teks
   * `deskripsi_layanan`: Teks Panjang
   * `kisaran_harga`: Uang

4. **Booking**
   * `id`: Unique Identifier
   * `pelanggan`: Relasi (→ Pengguna)
   * `tanggal_mulai`: Tanggal (Wajib)
   * `tanggal_selesai`: Tanggal (Wajib)
   * `total_harga`: Uang
   * `status_booking`: Pilihan (`Menunggu Konfirmasi`, `Dikonfirmasi`, `Selesai`, `Dibatalkan`)
   * `alasan_pembatalan`: Teks Panjang

5. **Rincian Booking**
   * `id`: Unique Identifier
   * `booking`: Relasi (→ Booking)
   * `peralatan`: Relasi (→ Peralatan)
   * `jumlah`: Angka Bulat
   * `subtotal`: Uang

6. **Jadwal Sewa**
   * `id`: Unique Identifier
   * `peralatan`: Relasi (→ Peralatan)
   * `booking`: Relasi (→ Booking)
   * `tanggal_mulai`: Tanggal
   * `tanggal_selesai`: Tanggal
   * `status`: Pilihan (`Terjadwal`, `Berlangsung`, `Selesai`)

7. **Transaksi**
   * `id`: Unique Identifier
   * `booking`: Relasi (→ Booking)
   * `tanggal_transaksi`: Tanggal & Jam
   * `metode_pembayaran`: Pilihan (`Tunai`, `Transfer`, `QRIS`)
   * `jumlah_bayar`: Uang (≥ 0)
   * `kembalian`: Uang
   * `status_transaksi`: Pilihan (`Berhasil`, `Pending`, `Gagal`)

8. **Pendapatan Bulanan**
   * `id`: Unique Identifier
   * `bulan`: Teks
   * `tahun`: Angka Bulat
   * `total_pendapatan`: Uang
   * `rekomendasi`: Teks Panjang

---

## 5. Aturan Bisnis (*Business Rules*)

1. **Pengguna:**
   * Email wajib diisi.
   * Email harus unik (tidak boleh ganda dalam database).
2. **Peralatan:**
   * Nama peralatan wajib diisi.
   * Harga sewa per hari harus bernilai positif (`harga_sewa_per_hari > 0`).
3. **Booking:**
   * Tanggal mulai dan tanggal selesai sewa wajib diisi.
   * Tanggal selesai tidak boleh lebih awal dari tanggal mulai.
4. **Jadwal Sewa (Pencegahan Double Booking):**
   * Unit peralatan tidak boleh berada pada rentang tanggal sewa yang bentrok/tumpang tindih (*overlapping date range*) dengan transaksi yang sudah dikonfirmasi.
5. **Transaksi:**
   * Jumlah bayar tidak boleh bernilai negatif (`jumlah_bayar >= 0`).

---

## 6. Alur Kerja Sistem (*Workflow*)

1. **Autentikasi:** Pelanggan masuk/mendaftar menggunakan Google Sign-In; data akun tersimpan secara otomatis.
2. **Katalog & Pengelolaan:** Admin memperbarui stok peralatan dan mengunggah gambar melalui penyimpanan file.
3. **Pengajuan Sewa:** Pelanggan memilih barang dari katalog, memasukkan tanggal mulai & selesai, serta mengajukan *booking*.
4. **Verifikasi & Pencegahan Bentrok:** Admin memverifikasi pesanan. Sistem melakukan pemeriksaan silang tanggal sewa pada tabel `Jadwal Sewa` untuk memastikan peralatan bebas bentrok sebelum booking dikonfirmasi.
5. **Transaksi & Integrasi WhatsApp:** Admin mencatat pembayaran (`Tunai`, `Transfer`, `QRIS`), lalu mengarahkan instruksi/konfirmasi ke obrolan WhatsApp pelanggan.
6. **Pencatatan & Laporan:** Sistem memperbarui status jadwal sewa, mencatat transaksi, serta memperbarui dashboard laporan & analitik.

---

## 7. Fitur Utama & Modul Sistem

1. **Autentikasi & Profil Pengguna**
   * Login/Register via Google OAuth 2.0.
   * Halaman manajemen profil dan riwayat pemesanan pelanggan.
2. **Katalog Peralatan**
   * Tampilan daftar unit beserta gambar, kategori, deskripsi, dan harga sewa.
3. **Manajemen Booking & Penjadwalan (Anti Double-Booking)**
   * Formulir *booking online* dengan pemilih tanggal (*date picker*).
   * Algoritma pengecekan ketersediaan stok/peralatan *real-time*.
   * Kalendar kontrol jadwal sewa bagi Admin.
4. **Pencatatan Transaksi & WhatsApp Redirect**
   * Pencatatan metode pembayaran (`Tunai`, `Transfer`, `QRIS`).
   * Tombol *redirect* cepat ke WhatsApp dengan format pesan konfirmasi otomatis.
5. **Laporan & Dashboard Analitik**
   * Laporan transaksi harian dan bulanan.
   * Laporan aktivitas persewaan dan tingkat utilitas peralatan.
   * Visualisasi grafik tren pendapatan bulanan dan saran/rekomendasi strategi iklan bagi bisnis.

---

## 8. Laporan & Keluaran (*Outputs*)

1. **Laporan Data Transaksi Harian & Bulanan**
   * **Deskripsi:** Menampilkan rincian seluruh transaksi, status pembayaran, serta akumulasi pendapatan.
   * **Periode:** Bulanan.
2. **Laporan Kegiatan Penyewaan & Utilitas Peralatan**
   * **Deskripsi:** Mengidentifikasi peralatan yang paling sering disewa (*most-popular items*) serta jadwal keterpaksaan unit.
   * **Periode:** Bulanan.
3. **Dashboard Analitik Pendapatan**
   * **Deskripsi:** Visualisasi grafik tren pendapatan bulanan, analisis performa bisnis, dan rekomendasi otomatis strategi pemasaran/iklan.
   * **Periode:** Bulanan.