# Setup Supabase dan OAuth Google

1. Buat project di Supabase.
2. Jalankan seluruh isi `database/schema.sql` melalui SQL Editor pada project baru. Skema ini menyiapkan tabel, RLS, fungsi ketersediaan, dan bucket Storage `equipment-images`. Untuk project yang sudah berisi data, backup lalu jalankan `database/migrations/20261121_reservation_profile_inventory.sql`; jangan menjalankan ulang seluruh schema awal pada database produksi.
3. Buka Authentication → Providers → Google, aktifkan Google provider.
4. Pada Google Cloud Console, buat OAuth Client ID bertipe Web application. Authorized redirect URI harus sama dengan callback URL yang diberikan Supabase (biasanya `https://<project-ref>.supabase.co/auth/v1/callback`).
5. Di Supabase → Authentication → URL Configuration, masukkan `http://localhost:5173` sebagai Site URL dan `http://localhost:5173/auth/callback` sebagai Redirect URL.
6. Copy `frontend/.env.example` menjadi `frontend/.env`, dan `backend/.env.example` menjadi `backend/.env`. Masukkan URL dan anon key project. Atur `VITE_RF_AUDIO_WHATSAPP` ke nomor WhatsApp bisnis RF AUDIO dalam format internasional tanpa tanda `+` (contoh Indonesia: `62812...`). Backend juga membutuhkan service role key; simpan hanya di backend.
7. Pelanggan dapat mendaftar melalui menu Buat Akun menggunakan email/password atau Google. Untuk membuat admin, login menggunakan Google/email lalu jalankan `update public.profiles set role='admin' where email='email-anda';` dari SQL Editor. Jangan memberikan role admin dari formulir publik.
8. Jalankan frontend dan backend pada dua terminal terpisah sesuai README.

## Catatan keamanan
- Jangan commit file `.env`.
- Service role key melewati RLS; hanya gunakan di backend dan lindungi endpoint dengan verifikasi JWT/role.
- Fungsi `get_equipment_availability(start,end)` menampilkan stok tersedia dan stok yang sedang dalam pengajuan/penyewaan. Fungsi `confirm_booking` memvalidasi ulang stok secara atomik di database.
- Upload gambar hanya dapat dilakukan oleh admin melalui bucket `equipment-images`; bucket bersifat public-read untuk menampilkan foto katalog.
- Sebelum production, uji concurrency booking, audit log transaksi, validasi upload gambar, kebijakan backup, dan konfigurasi domain HTTPS.
