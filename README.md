# FinCycle (React + Supabase)

Aplikasi keuangan pribadi: transaksi, kategori, dashboard, kalender, cicilan, tabungan,
anggaran, laporan (PDF/Excel), profil, dan admin.

Ikuti langkah di bawah **berurutan**. Jangan lanjut sebelum bagian **Cek** berhasil.

---

## Langkah 1 - Pasang alat

1. **Node.js 24 LTS** (minimal 22.22) dari https://nodejs.org
2. **VS Code**
3. **Git** (dibutuhkan untuk online di Langkah 8)

**Cek:** buka terminal, jalankan `node -v`. Hasilnya `v24...` atau minimal `v22.22`.

## Langkah 2 - Buka project

1. Ekstrak `fincycle-react.zip`.
2. Di VS Code: **File > Open Folder**, pilih folder `fincycle-react` (yang berisi `package.json`).
3. Buka **Terminal > New Terminal**, lalu jalankan:

```bash
npm install
```

**Cek:** muncul folder `node_modules` dan tidak ada tulisan `ERR!`.

## Langkah 3 - Buat database di Supabase

1. Daftar di https://supabase.com, lalu buat **project baru**. Simpan password databasenya.
2. Buka **SQL Editor > New query**.
3. Buka file `supabase/schema.sql`, salin **seluruh** isinya, tempel, lalu klik **Run**.

> Kalau kamu sudah pernah menjalankan `schema.sql` atau `admin.sql` versi sebelumnya,
> **buat project Supabase baru**. File ini hanya untuk database yang masih kosong.

**Cek:** muncul "Success". Di **Table Editor** ada `profiles`, `transactions`, `categories`,
`installments`, `savings_goals`, `saving_entries`, dan `budgets`.
Di **Storage** ada bucket `savings`.

## Langkah 4 - Atur login di Supabase

Di menu **Authentication**:

1. Pengaturan provider **Email**: matikan **Confirm email** (supaya mudah saat development).
2. **URL Configuration**:
   - Site URL: `http://localhost:5173`
   - Redirect URLs: tambahkan `http://localhost:5173/**`

## Langkah 5 - Hubungkan aplikasi ke Supabase

1. Salin file `.env.example`, beri nama salinannya `.env.local`.
2. Isi dua nilai berikut (ada di tombol **Connect** atau **Project Settings > API Keys**):

```
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
```

**Jangan pernah** mengisi `secret` atau `service_role` key. Semua isi `.env.local`
yang diawali `VITE_` bisa dibaca siapa pun yang membuka aplikasimu.

3. Jalankan:

```bash
npm run dev
```

**Cek:** buka http://localhost:5173 dan halaman depan FinCycle muncul.
Kalau mengubah `.env.local`, matikan server (Ctrl+C) lalu jalankan lagi.

## Langkah 6 - Buat akun dan admin

1. Klik **Daftar**, buat akunmu.
2. Daftar satu akun lagi untuk admin.
3. Di **SQL Editor**, jalankan (ganti emailnya dengan email akun admin):

```sql
update profiles set is_admin = true
where id = (select id from auth.users where email = 'admin@contoh.com');
```

4. Keluar lalu masuk lagi dengan akun admin.

**Cek:** akun admin langsung masuk ke halaman **Admin**. Akun biasa tidak punya menu itu.

## Langkah 7 - Tes semua fitur

Centang satu per satu sebelum dikumpulkan:

- [ ] Tambah pemasukan dan pengeluaran, ubah, lalu hapus
- [ ] Buat anggaran, isi pengeluaran sampai 80%, muncul peringatan di Dashboard
- [ ] Buat cicilan, bayar sampai **Lunas**
- [ ] Buat tabungan dengan gambar, tambah melebihi target (harus ditolak)
- [ ] Unduh laporan PDF dan Excel
- [ ] Masuk dengan akun lain: **tidak boleh** melihat data akun pertama
- [ ] Sebagai admin: nonaktifkan user, lalu coba masuk dengan user itu

## Langkah 8 - Online di Vercel

1. Buat repository kosong di GitHub, lalu di terminal project:

```bash
git init
git add .
git commit -m "FinCycle React + Supabase"
git branch -M main
git remote add origin https://github.com/USERNAME/fincycle.git
git push -u origin main
```

`.env.local` sudah masuk `.gitignore`, jadi tidak ikut terunggah.

2. Di https://vercel.com pilih **Add New > Project**, import repository tadi.
3. Di **Environment Variables**, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Klik **Deploy**.
5. Kembali ke Supabase **Authentication > URL Configuration**:
   ganti Site URL dengan alamat Vercel-mu, dan tambahkan `https://alamat-kamu.vercel.app/**`
   ke Redirect URLs.

**Cek:** buka alamat Vercel di HP, masuk, buka halaman Transaksi, lalu refresh. Tidak boleh 404.

---

## Soal email (lupa password)

Email bawaan Supabase hanya mengirim ke **anggota tim project Supabase-mu** dan jumlahnya
sangat dibatasi. Jadi fitur lupa password hanya bisa dites dengan emailmu sendiri.
Supaya bisa dipakai orang lain, pasang **Custom SMTP** (misalnya Brevo atau Resend) di
pengaturan Authentication, baru nyalakan lagi **Confirm email**.

## Kalau ada masalah

| Gejala | Penyebab dan solusi |
|---|---|
| "Supabase belum dikonfigurasi" | `.env.local` belum ada atau salah nama. Restart `npm run dev`. |
| "Profil tidak bisa dimuat" | Akun dibuat sebelum `schema.sql` dijalankan. Hapus user di Authentication > Users, daftar lagi. |
| SQL error "already exists" | Database tidak kosong. Buat project Supabase baru. |
| Daftar berhasil tapi diminta cek email | **Confirm email** masih menyala (Langkah 4). |
| "Failed to fetch" | URL salah, atau project Supabase sedang dijeda (buka dashboard lalu restore). |
| `npm install` menolak versi Node | Perbarui Node.js (Langkah 1). |

## Isi project

```
supabase/schema.sql      tabel, aturan akses (RLS), dan fungsi
src/main.jsx, App.jsx    titik mulai dan daftar halaman
src/auth.jsx             status login
src/lib/                 koneksi Supabase, format rupiah/tanggal, ekspor
src/components/          layout, proteksi halaman, form, grafik, kalender
src/pages/               satu file per halaman
```

## Perbedaan dengan versi Laravel

- Tabungan punya pemilik dan mengurangi saldo tersedia.
- Sisa cicilan dihitung dari riwayat pembayaran, tidak disimpan terpisah.
- Baru: kategori, anggaran bulanan, pengingat jatuh tempo (tampil di Dashboard, bukan notifikasi).
- Admin **tidak bisa** melihat transaksi user, jadi halaman transaksi dan laporan admin
  tidak dibawa. Admin hanya melihat statistik dan mengelola akun.
- Menghapus user lewat admin harus dinonaktifkan dulu.
- Data lama di MySQL tidak dipindahkan.

## Yang perlu kamu tahu

- Aturan keamanan ada di database (Row Level Security). Jangan dimatikan.
- Klaim seperti jumlah pengguna atau "enkripsi tingkat bank" dari versi lama sengaja dibuang.
