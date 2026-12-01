# P7-06A — Locations Management (Frontend)

## Cakupan

- Menu **Organization** untuk pengguna terautentikasi membuka halaman Locations.
- List lokasi menggunakan `GET /api/v1/locations?page=&limit=`, pagination server 20 record.
- Tambah melalui `POST /api/v1/locations`, edit melalui `PUT /api/v1/locations/{id}` dan hapus dengan konfirmasi melalui `DELETE /api/v1/locations/{id}`.
- Validasi client: code 1–15, name 1–60 karakter; backend tetap sumber kebenaran.
- Penanganan HTTP 401 mengakhiri sesi; 403, 409, 404 dan 400 menghasilkan pesan tanpa mengubah state data.
- Tidak mengubah migrasi, seeder, auth, Dashboard, atau Locations selector existing.

## Penting — izin `dev_ui_admin`

Akun `dev_ui_admin` mempunyai permission `locations.read`, **bukan** `locations.create`, `locations.update`, atau `locations.delete`. Karena itu **GET diharapkan 200, mutation diharapkan 403**. Jangan memperluas permission development tanpa approval. Tombol mutation tetap terlihat karena endpoint `/auth/me` atau `/permissions` belum ada; backend selalu otoritatif (default deny). Tidak ada klaim permission dari payload JWT.

## Instalasi

Ekstrak patch ZIP dari root repository `time-attendance-web` (periksa file list sebelum overwrite). Jalankan `npm run typecheck` dan `npm run build`. Jalankan backend dan frontend seperti biasa.

## Acceptance

1. Login `dev_ui_admin`, buka **Organization**. Dua lokasi fixture P7C Jakarta/Bandung tampil dengan nama dan code.
2. Buka editor lalu batalkan; record tidak berubah.
3. Coba create menggunakan kode contoh sementara (misalnya `P7C-TRY`) dan lihat HTTP 403. Tidak ada data baru.
4. Jangan mencoba DELETE terhadap record fixture yang berelasi hanya untuk testing. Sebagai akun read-only, tidak ada mutasi yang seharusnya berhasil.
5. Uji paging hanya jika jumlah lokasi >20; jika belum, catat NOT RUN.
6. Periksa Dashboard dan dropdown lokasi existing tetap normal.
7. Dengan akun yang memang diberi izin mutasi, uji create/update/delete terpisah menggunakan record yang dibuat khusus untuk pengujian tersebut. Catat 409 untuk duplikasi dan FK conflict. Jangan gunakan `ta_dev` untuk fixture integration test disposable.

## Validasi

Typecheck, build dan uji browser pada environment pengguna masih **NOT RUN** saat paket dibuat.
