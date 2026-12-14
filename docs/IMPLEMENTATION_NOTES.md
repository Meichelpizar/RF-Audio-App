# Cakupan implementasi

| PRD | Implementasi awal |
|---|---|
| Autentikasi | Supabase Auth email/password untuk pelanggan dan Google OAuth untuk pelanggan/admin; role dibaca dari profil server-side |
| Profil pelanggan dan role | Tabel `profiles`, pelanggan/admin terpisah melalui route dan RLS |
| Katalog peralatan | Katalog publik, kategori dan pencarian; admin tambah/edit dengan upload Storage, stok dan arsip item |
| Booking online | Form tanggal, peralatan, lokasi dan catatan; satu unit/paket per booking, status awal `pending` |
| Anti double-booking | RPC `create_booking_request` mengunci stok dan membuat booking pending secara atomik; `confirm_booking` memvalidasi ulang stok saat konfirmasi |
| Jadwal admin | Data jadwal dibuat ketika booking dikonfirmasi; tampilan operasional booking tersedia |
| Transaksi | Admin dapat mencatat pembayaran tunai/transfer/QRIS; halaman riwayat transaksi |
| WhatsApp | Tautan WhatsApp otomatis berisi ringkasan reservasi setelah data booking berhasil disimpan; nomor bisnis diatur lewat environment |
| Analitik | Grafik pendapatan berdasarkan transaksi berhasil dan ringkasan booking/stok |
| Rekomendasi | Panduan berbasis data; bukan model prediktif otomatis pada versi awal |
| Light/dark mode | Toggle tema dan preferensi tersimpan di browser |

## Batasan yang perlu diketahui
- Katalog menampilkan data contoh saat Supabase belum diatur. Login, booking dan mutasi database baru aktif setelah konfigurasi Supabase.
- Integrasi OAuth membutuhkan setup di Supabase dan Google Cloud Console.
- Rekap pendapatan berasal dari transaksi berstatus `successful`, bukan langsung dari total booking.
- Implementasi ini fondasi aplikasi/MVP. Lakukan pengujian integrasi dan keamanan sebelum digunakan untuk operasional produksi.


## Perubahan fitur revisi
- Landing page tidak lagi menampilkan bagian Layanan.
- Reservasi menggunakan satu unit/paket per booking; tidak ada input kuantitas. Setelah insert booking dan detail berhasil, pelanggan mendapatkan tautan WhatsApp berisi ringkasan pesanan. Booking tetap disimpan di Supabase dan dimuat pada dashboard pelanggan.
- Dashboard pelanggan memiliki menu Profil (nama, telepon/WhatsApp, alamat, catatan) dan tidak memiliki menu Katalog Peralatan.
- Autentikasi mendukung register/login email-password dan Google OAuth. Role diambil dari `profiles.role`; role publik selalu `customer`, sedangkan admin ditetapkan secara manual oleh pemilik sistem. Route guard mengarahkan role ke dashboard yang sesuai.
- Dashboard admin memiliki menu Akun Pelanggan dan tidak lagi menampilkan menu Pengaturan.
- Tambah/Edit Peralatan menggunakan form yang sama dan upload file ke bucket Supabase Storage `equipment-images`; stok unit tetap dikelola admin.
- Fungsi SQL `get_equipment_availability` menghitung stok yang sedang memiliki booking berstatus pending atau confirmed pada rentang tanggal yang dipilih. Realtime database subscription memperbarui data booking/profil.

### Konfigurasi tambahan
Isi `VITE_RF_AUDIO_WHATSAPP` pada `frontend/.env` dengan nomor WhatsApp RF AUDIO format internasional tanpa tanda plus. Pastikan bucket `equipment-images` dan policy Storage dibuat melalui `database/schema.sql`.

## Strukturisasi source code

Source code frontend telah dipisahkan dari komponen monolitik menjadi modul halaman di `frontend/src/pages/`, komponen bersama di `frontend/src/components/`, model di `frontend/src/types/`, data demo di `frontend/src/data/`, serta formatter di `frontend/src/utils/`. `App.tsx` difokuskan untuk state global dan route guard.

Source code backend telah dipisahkan menjadi konfigurasi Supabase (`backend/src/config/`), middleware otorisasi (`backend/src/middleware/`), dan route API (`backend/src/routes/`). `backend/src/index.ts` hanya bertugas menginisialisasi Express dan memasang route.

Peta lengkap tanggung jawab file dan endpoint tersedia pada `docs/STRUKTUR_PROJECT.md`.
