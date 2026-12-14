# RF AUDIO — Sistem Booking & Reservasi Online

Aplikasi full-stack dalam satu repository, dengan frontend, backend API, dan skema database Supabase terpisah dalam folder masing-masing. Tidak menggunakan Laravel.

## Stack
- Frontend: React + Vite + TypeScript
- Backend: Node.js + Express + TypeScript
- Database & Auth: Supabase (PostgreSQL, Supabase Auth, Row Level Security)
- Login Google: Supabase OAuth
- Tema: terang/gelap, disimpan di browser
- Visualisasi: Recharts

## Struktur folder
```text
rf-audio-app/
├── frontend/       # aplikasi web pelanggan dan admin
├── backend/        # REST API dan endpoint analitik
├── database/       # SQL schema, RLS, trigger anti double-booking, seed
├── docs/           # panduan konfigurasi
├── .env.example
└── README.md
```

## Persyaratan
Node.js 20+ dan project Supabase.

## 1. Siapkan Supabase
1. Buat project di https://supabase.com.
2. Untuk project Supabase baru, jalankan `database/schema.sql`. Jika project sudah menggunakan schema versi sebelumnya, backup database lalu jalankan `database/migrations/20261121_reservation_profile_inventory.sql` sebagai migrasi pembaruan.
3. Buka Authentication → Providers → Google dan aktifkan provider Google.
4. Isi Google Client ID/Secret dari Google Cloud Console. Tambahkan URL callback Supabase yang ditampilkan di dashboard Supabase ke OAuth client.
5. Di Authentication → URL Configuration, set Site URL ke `http://localhost:5173` dan tambahkan Redirect URL `http://localhost:5173/auth/callback`.
6. Buat akun melalui Google. Untuk memberi akses admin, jalankan SQL berikut di SQL Editor (ganti email):
   ```sql
   update public.profiles set role = 'admin' where email = 'email-admin-anda@example.com';
   ```
   Pendaftaran publik tidak dapat memilih role admin sendiri.

## 2. Konfigurasi environment
Salin `.env.example` menjadi `.env` di root, lalu isi nilai dari Supabase Project Settings → API. Salin juga nilai yang sama ke `frontend/.env` dan `backend/.env` (template masing-masing disediakan).

- `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`: frontend.
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`: backend. **Jangan pernah memasukkan service role key ke frontend atau commit ke Git.**
- `VITE_API_BASE_URL=http://localhost:4000/api`

## 3. Jalankan aplikasi
Terminal 1:
```bash
cd backend
npm install
npm run dev
```
Terminal 2:
```bash
cd frontend
npm install
npm run dev
```
Buka `http://localhost:5173`.

## Modul yang tersedia
- Landing page dan katalog peralatan (tanpa bagian Layanan)
- Login email/password, pendaftaran mandiri pelanggan, dan Google OAuth melalui Supabase Auth
- Pemisahan role: pelanggan hanya dapat membuka area pelanggan, admin hanya dapat membuka area admin
- Area pelanggan: profil yang dapat diperbarui, pengajuan booking, riwayat dan status booking (tanpa menu katalog)
- Area admin: ringkasan dashboard, katalog/peralatan, booking, transaksi, laporan, dan daftar akun pelanggan
- Validasi stok dan bentrok tanggal melalui fungsi database; status pending dan confirmed ikut mengurangi ketersediaan
- Upload gambar peralatan ke Supabase Storage (bucket `equipment-images`)
- Tombol WhatsApp otomatis setelah booking tersimpan; nomor bisnis diatur melalui `VITE_RF_AUDIO_WHATSAPP`
- Transaksi Tunai/Transfer/QRIS dan tautan WhatsApp
- Grafik pendapatan
- Toggle light/dark mode

## Catatan implementasi
Ini adalah fondasi aplikasi yang siap dikembangkan dan dihubungkan ke project Supabase milik Anda. Fitur autentikasi dan query membutuhkan kredensial Supabase yang valid. Integrasi pembayaran otomatis belum dibuat; transaksi dicatat admin dan konfirmasi diteruskan melalui WhatsApp, sesuai PRD. Sebelum production, tambahkan pengujian, rate limiting, logging, backup, dan audit log perubahan transaksi.

### Menjalankan dari root (opsional)
Jika ingin mengelola dependency sebagai satu workspace, jalankan `npm install` dari folder root lalu `npm run dev`. Alternatifnya, jalankan frontend dan backend di dua terminal seperti langkah sebelumnya.

## Peta struktur source code

Untuk mengetahui fungsi setiap file frontend dan backend, baca [`docs/STRUKTUR_PROJECT.md`](docs/STRUKTUR_PROJECT.md). Dokumentasi tersebut memetakan file berdasarkan menu/halaman, route, endpoint API, serta panduan menambah fitur.

Frontend telah dipisah berdasarkan tanggung jawab: `pages/` untuk Landing Page, autentikasi, reservasi, Dashboard Pelanggan, Dashboard Admin, dan transaksi; `components/` untuk komponen lintas halaman; `types/`, `data/`, dan `utils/` untuk model, data demo, serta fungsi bantu.

Backend dikelompokkan menjadi `config/`, `middleware/`, dan `routes/`. `index.ts` hanya menginisialisasi server dan memasang route.
