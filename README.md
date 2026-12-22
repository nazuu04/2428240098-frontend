# Klinik Sehat

Antarmuka React untuk registrasi akun, login, dan pengelolaan data pasien melalui REST API.
Tampilan menggunakan tema gelap dan aksen teal yang sudah ada di proyek.

## Menjalankan aplikasi

1. Di folder utama repository, salin `.env.example` menjadi `.env`.
2. Atur `MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, dan `ADMIN_PASSWORD`. Gunakan secret acak
   minimal 32 karakter dan kata sandi admin unik minimal 12 karakter.
3. Jalankan MongoDB.
4. Di folder utama repository, jalankan `npm install` lalu `npm start`.
5. Di folder `2428240098-frontend`, jalankan `npm install` lalu `npm run dev`.

Frontend development memakai API lokal `http://localhost:3000`. Untuk production, frontend
menggunakan API pada path `/api` di domain yang sama. Endpoint API tetap tersedia dengan path
langsung (misalnya `/auth/register`) dan dengan prefix `/api` (misalnya `/api/auth/register`).

## Deploy ke Vercel

Proyek ini dikonfigurasi agar Vercel membangun frontend ke folder `public` dan menjalankan Express
sebagai backend. Hubungkan repository ke Vercel dari folder root, lalu tambahkan environment
variables berikut di Project Settings:

- `MONGO_URI`: URI MongoDB yang dapat diakses dari Vercel (misalnya MongoDB Atlas; bukan localhost).
- `JWT_SECRET`: secret acak minimal 32 karakter.
- `ADMIN_EMAIL` dan `ADMIN_PASSWORD`: kredensial admin awal; gunakan password unik minimal 12
  karakter.

Jangan menyimpan nilai rahasia di repository. Setelah environment variables diatur, deploy ulang
agar frontend dan API tersedia pada domain yang sama.

## Akun dan akses

- `POST /auth/register` membuat akun dengan peran `user`; formulir memvalidasi nama, email,
  kata sandi, konfirmasi, dan alamat bersarang (`alamat.kota`, `alamat.detail`).
- `POST /auth/login` mengembalikan token JWT. Frontend menyimpannya di `localStorage` dan
  mengirimkannya sebagai `Authorization: Bearer <token>` pada permintaan API.
- `GET /auth/me` memeriksa token. Halaman data dan endpoint `/patients` memerlukan sesi aktif.
- Pengguna dapat membaca, menambah, dan memperbarui pasien. DELETE hanya diizinkan untuk peran
  `admin`.
- Koleksi dokter tersedia untuk pengguna login. Pengguna dapat menambahkan dokter (`POST
  /doctors`); hanya admin yang dapat mengubah atau menghapus dokter (`PUT /doctors/:id`,
  `DELETE /doctors/:id`).
- Form pasien menghubungkan pasien ke koleksi dokter melalui referensi `dokter`; daftar pasien
  menampilkan dokter pemeriksa. Dokter yang masih menangani pasien tidak dapat dihapus sampai
  hubungan pasien dilepas.
- Riwayat kunjungan pasien menyimpan tanggal, keluhan, diagnosis, dan referensi dokter pemeriksa
  pada setiap catatan. Endpoint `POST /patients/:id/kunjungan` memakai dokter yang dipilih, atau
  dokter utama pasien jika ID dokter tidak dikirim.
- Saat server mulai, `ADMIN_EMAIL` dan `ADMIN_PASSWORD` membuat akun admin jika belum ada, atau
  menaikkan akun email tersebut menjadi admin. Tanpa konfigurasi itu, admin dapat dikelola
  langsung di database.

Data pasien menyimpan `alamat` sebagai teks agar tetap cocok dengan model REST API yang ada.
Formulir tetap mengelola alamat sebagai state bersarang, lalu menyatukan detail dan kota saat
mengirim data.
