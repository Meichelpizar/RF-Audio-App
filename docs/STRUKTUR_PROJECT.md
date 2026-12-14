# Struktur Project RF AUDIO

Dokumen ini menjelaskan pembagian file berdasarkan tanggung jawab agar perubahan fitur lebih mudah dicari dan tidak menumpuk di satu file.

## 1. Gambaran besar

```text
rf-audio-app/
├── frontend/                 # Aplikasi yang dibuka pelanggan dan admin di browser
│   └── src/
│       ├── App.tsx            # Kerangka aplikasi, state global, routing, dan route guard
│       ├── main.tsx           # Titik awal React; memasang BrowserRouter dan App
│       ├── supabase.ts        # Inisialisasi client Supabase untuk frontend
│       ├── types/              # Definisi tipe data TypeScript
│       ├── data/               # Data contoh/fallback untuk mode demo
│       ├── utils/              # Fungsi bantu yang dapat dipakai ulang
│       ├── components/         # Komponen UI kecil yang digunakan lintas halaman
│       └── pages/              # Komponen halaman berdasarkan fungsi/menu
├── backend/                  # REST API server-side (Express)
│   └── src/
│       ├── index.ts            # Membuat server, middleware global, dan memasang route
│       ├── config/             # Konfigurasi koneksi service eksternal
│       ├── middleware/         # Pemeriksaan autentikasi dan hak akses
│       └── routes/             # Endpoint API dikelompokkan berdasarkan domain
├── database/
│   ├── schema.sql              # Struktur database utama untuk instalasi baru
│   └── migrations/             # Perubahan skema bertahap untuk database yang sudah berjalan
└── docs/                       # PRD, setup, catatan implementasi, dan dokumentasi struktur
```

## 2. Frontend: fungsi setiap file

| File | Fungsi | Kapan file ini diubah? |
|---|---|---|
| `src/main.tsx` | Entry point React dan pemasangan router | Saat mengubah bootstrap aplikasi atau provider global |
| `src/App.tsx` | Mengatur state sesi, profil, data booking/peralatan, tema, notifikasi, navigasi, dan pembatasan rute | Saat menambah route, mengubah redirect login, atau aturan role |
| `src/supabase.ts` | Membuat koneksi Supabase menggunakan environment frontend | Saat mengubah URL/key publik Supabase |
| `src/types/models.ts` | Tipe `Equipment` dan `Booking` | Saat bentuk data peralatan/booking berubah |
| `src/data/demo.ts` | Data contoh ketika aplikasi berjalan tanpa data Supabase | Saat mengubah konten demo/fallback |
| `src/utils/format.ts` | Formatter nilai rupiah (`money`) | Saat menambah format angka/tanggal/teks reusable |
| `src/components/DataDisplay.tsx` | Tabel booking dan label status yang dipakai halaman pelanggan/admin | Saat mengubah tampilan tabel booking/status |
| `src/pages/LandingPage.tsx` | Landing page publik, hero, katalog peralatan, dan cara booking | Saat mengubah beranda publik |
| `src/pages/AuthPages.tsx` | Form login, register, Google OAuth, dan callback autentikasi | Saat mengubah alur masuk/daftar atau redirect setelah login |
| `src/pages/BookingPage.tsx` | Form reservasi, validasi tanggal/ketersediaan, penyimpanan booking, dan tautan WhatsApp | Saat mengubah proses reservasi |
| `src/pages/CustomerDashboard.tsx` | Dashboard pelanggan: ringkasan, riwayat booking, dan profil | Saat mengubah menu atau informasi pelanggan |
| `src/pages/AdminDashboard.tsx` | Dashboard admin: ringkasan, booking, inventaris, akun, transaksi, dan laporan | Saat mengubah fitur operasional admin |
| `src/pages/TransactionsPanel.tsx` | Daftar transaksi pembayaran yang ditampilkan pada dashboard admin | Saat mengubah daftar/kolom transaksi |
| `src/styles.css` | Seluruh styling, layout responsif, dan tema terang/gelap | Saat mengubah desain visual |

### Cara kerja routing frontend

- `/` menampilkan `LandingPage`.
- `/login` dan `/register` ditangani `AuthPages`.
- `/auth/callback` memeriksa profil dan mengarahkan akun ke dashboard sesuai role.
- `/booking` hanya boleh dibuka akun pelanggan aktif.
- `/customer` hanya boleh dibuka akun pelanggan aktif; admin diarahkan ke `/admin`.
- `/admin/*` hanya boleh dibuka akun admin aktif; pelanggan diarahkan ke `/customer`.

`App.tsx` adalah pengatur rute dan state global, bukan tempat menulis seluruh isi halaman. Isi tampilan halaman berada di folder `pages/`.

## 3. Backend: fungsi setiap file

| File | Fungsi | Kapan file ini diubah? |
|---|---|---|
| `src/index.ts` | Membuat Express app, CORS, JSON parser, memasang route, dan menjalankan server | Saat mengubah konfigurasi server atau memasang kelompok endpoint baru |
| `src/config/supabase.ts` | Membuat client Supabase server menggunakan service-role key | Saat mengubah konfigurasi koneksi database server |
| `src/middleware/requireAdmin.ts` | Memvalidasi bearer token, mengambil profil, dan memastikan role admin aktif | Saat mengubah kebijakan akses endpoint admin |
| `src/routes/health.ts` | Endpoint pemeriksaan server `GET /api/health` | Saat mengubah health check |
| `src/routes/admin.ts` | Endpoint admin untuk ringkasan, daftar akun pelanggan, dan pendapatan | Saat mengubah API dashboard admin |

### Endpoint backend yang tersedia

| Method | Endpoint | Hak akses | Kegunaan |
|---|---|---|---|
| GET | `/api/health` | Publik | Memeriksa status API dan konfigurasi Supabase |
| GET | `/api/admin/summary` | Admin aktif | Ringkasan booking, booking pending, peralatan aktif, pendapatan bulan berjalan |
| GET | `/api/admin/accounts` | Admin aktif | Daftar profil pelanggan |
| GET | `/api/admin/revenue` | Admin aktif | Agregasi pendapatan enam bulan terakhir |

Semua endpoint `/api/admin/*` melewati middleware `requireAdmin`. Jangan mengirim `SUPABASE_SERVICE_ROLE_KEY` ke frontend.

## 4. Database

- `database/schema.sql`: skema dasar untuk database baru. Berisi tabel, relasi, indeks, policy RLS, fungsi, trigger, dan konfigurasi storage sesuai isi file SQL.
- `database/migrations/20261121_reservation_profile_inventory.sql`: migrasi tambahan untuk kebutuhan reservasi, profil, dan ketersediaan inventaris pada database yang sudah ada.

Jika database sudah berisi data produksi, gunakan migration yang sesuai dan backup database terlebih dahulu. Jangan menjalankan ulang skema dasar secara sembarang pada database yang sudah berjalan.

## 5. Dokumentasi

| File | Isi |
|---|---|
| `README.md` (root) | Ringkasan project dan cara menjalankan aplikasi |
| `docs/PRD.md` | Kebutuhan produk, aktor, fitur, dan alur bisnis |
| `docs/IMPLEMENTATION_NOTES.md` | Catatan implementasi dan batasan fitur |
| `docs/SETUP_SUPABASE.md` | Konfigurasi Supabase, environment, dan database |
| `docs/STRUKTUR_PROJECT.md` | Peta file dan tanggung jawab setiap modul |

## 6. Panduan menambah fitur

1. Tentukan fitur milik halaman mana (publik, pelanggan, atau admin).
2. Tambahkan atau ubah tampilan di file `pages/` yang sesuai.
3. Komponen UI yang dipakai di beberapa halaman diletakkan di `components/`.
4. Definisi bentuk data diletakkan di `types/`.
5. Aturan data yang harus aman dan tidak boleh dipercayakan ke browser diletakkan di database/RLS atau backend.
6. Jika menambah endpoint, buat/ubah file di `backend/src/routes/`, pasang middleware yang tepat, lalu daftarkan di `backend/src/index.ts`.
7. Perbarui `database/schema.sql` dan buat migration baru untuk perubahan database yang harus diterapkan ke instalasi yang sudah berjalan.
8. Perbarui dokumentasi bila alur setup, route, endpoint, atau struktur berubah.
