# P7-06C — Positions CRUD Frontend

Patch **web only**, based on P7-06B. Menu **Positions** memakai kontrak GET/POST/PUT/DELETE `/api/v1/positions`.

## Fitur
- Daftar (server pagination), Add, Edit, Delete dengan konfirmasi, status aktif.
- Nilai `meal_allowance` dan `transport_allowance` dengan maksimal dua digit desimal; tidak menerima scientific notation atau angka negatif. Backend tetap sumber validasi akhir.
- Form memakai modal dan kelas `.locations-dialog-actions` existing agar tombol Cancel/Save sejajar.
- Error 401 memicu logout existing; 403/404/409 ditampilkan ke pengguna.

## Validasi
1. Dari direktori `D:\Projects\me\time-attendance-web`: `npm run typecheck` lalu `npm run build`.
2. Login, buka menu **Positions**, cek data API dan pagination.
3. Add posisi percobaan dengan allowance `0.00` dan `15000.25`; Edit; hapus posisi yang tidak direferensikan.
4. Periksa Cancel tanpa perubahan tersimpan dan alignment dua tombol.
5. Jika 403, akun `dev_ui_admin` mungkin belum punya izin `positions.read/create/update/delete`. Verifikasi kode izin backend sebelum grant; tidak boleh bypass.

## Batasan
Tidak menyentuh backend, database, Docker, migration, ataupun data fixture `ta_dev` secara otomatis. Tidak mengubah fitur P7-06B.
