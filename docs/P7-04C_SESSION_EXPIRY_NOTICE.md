# P7-04C — Session Expiration Notice

Patch incremental atas P7-04B. Fokus hanya pada pesan setelah session timeout.

## Perubahan
- Ketika timer berdasarkan `expires_at` dari backend habis, sesi dibersihkan dari memori, pengguna kembali ke Login, dan tampil pesan: **Your session has expired. Please sign in again.**
- Sign Out manual dan navigasi biasa ke Login tidak menampilkan pesan expired.
- Login berhasil menghapus pesan sebelumnya.
- Tidak menambahkan penyimpanan token, refresh token, API baru, atau mengubah backend.

## Validasi lokal
1. Terapkan ZIP ke root `D:\Projects\me\time-attendance-web` (bukan backend).
2. Jalankan `npm run typecheck` dan `npm run build`.
3. Login lalu biarkan Dashboard tanpa aktivitas sampai `AUTH_TOKEN_TTL` berakhir: harus kembali ke Login dengan notice expired.
4. Login ulang: notice hilang; Sign Out manual: notice tidak tampil.
5. Refresh browser saat Login/Dashboard: token hilang seperti sebelumnya, tetapi pesan expired tidak ditampilkan untuk refresh biasa.

## Batas pengujian
Status HTTP 401 dari *future protected dashboard requests* belum dihubungkan ke session handler di patch ini; itu harus ditangani saat P7-05A API reporting diintegrasikan. Saat ini timer existing sudah menangani expiry idle.
