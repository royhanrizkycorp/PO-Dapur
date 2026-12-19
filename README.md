# PO Dapur versi web (Vercel + Supabase)

Aplikasi PO Dapur yang bisa dibuka di laptop lewat browser dan dipasang di HP Android.
Semua layanan memakai paket gratis. Baca foto menu sementara dimatikan, jadi menu diupload dalam bentuk Excel.

## Isi folder

| Folder / file | Fungsi |
|---|---|
| `public/` | Aplikasi PO Dapur, tampilan HP, file pemasangan Android, ikon |
| `api/config.js` | Memberi alamat Supabase ke browser |
| `supabase/setup.sql` | Membuat tabel data dan aturan keamanan |
| `vercel.json` | Pengaturan Vercel (folder `public`) |

## Langkah pasang

### 1. Supabase
1. Buka proyek Supabase, masuk ke **SQL Editor**, tempel seluruh isi `supabase/setup.sql`, lalu klik **Run**. Kalau sudah pernah dijalankan, boleh dijalankan lagi.
2. **Authentication > Sign In / Providers**: matikan **Allow new users to sign up**.
3. **Authentication > Users > Add user > Create new user**: isi email dan kata sandi, centang **Auto Confirm User**.
4. **Project Settings > API Keys**: salin **Project URL** dan **anon public key** (di proyek baru namanya **Publishable key**).

### 2. GitHub
1. Buat repository baru (boleh private), misalnya `po-dapur`.
2. **Add file > Upload files**, seret semua isi folder ini (`public`, `api`, `supabase`, `vercel.json`, `package.json`, `README.md`, `.gitignore`), lalu **Commit changes**.

### 3. Vercel
1. Daftar di vercel.com dengan **Continue with GitHub** dan pilih paket **Hobby** (gratis).
2. **Add New > Project**, pilih repository `po-dapur`, klik **Import**.
3. Framework Preset: **Other**. Bagian Build and Output biarkan bawaan.
4. Buka **Environment Variables**, tambahkan:
   - `SUPABASE_URL` = Project URL
   - `SUPABASE_ANON_KEY` = anon public key / Publishable key
5. Klik **Deploy**. Setelah selesai, alamatnya seperti `po-dapur.vercel.app`.
   Kalau variabel diisi setelah deploy, buka **Deployments**, titik tiga pada deploy terakhir, lalu **Redeploy**.

### 4. Coba di laptop
1. Buka alamatnya, lalu masuk dengan email dan kata sandi dari langkah 1.3.
2. Pindahkan data lama: di versi Claude buka **Lainnya > Unduh cadangan**. Di versi web buka **Lainnya > Pulihkan dari file**, lalu pilih file `.json` tadi.

### 5. Pasang di HP Android
1. Buka alamat yang sama di **Chrome** Android, lalu masuk.
2. Ketuk **Pasang aplikasi** di atas. Kalau tidak muncul: menu titik tiga Chrome, lalu **Instal aplikasi** atau **Tambahkan ke layar utama**.
3. Buka dari ikon PO Dapur. Tampilannya layar penuh dengan menu di bawah.

## Catatan
- Paket Hobby Vercel ditujukan untuk pemakaian pribadi (non-komersial). Kalau nanti dibutuhkan, Cloudflare Pages juga gratis dan boleh untuk usaha.
- Supabase gratis berhenti sementara jika 7 hari tidak dipakai. Setelah libur panjang, buka dashboard Supabase dan klik **Restore** bila perlu.
- Baca foto bisa diaktifkan lagi nanti (perlu fungsi baca foto dan saldo Claude API). Di `public/platform.js` nilainya `FOTO_AKTIF = false`.
- Jangan pernah menaruh data login bank, PIN, atau isi sheet MUTASI REKENING di repository, aplikasi, maupun file cadangan.
