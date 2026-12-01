# P7-06B — Organization Levels CRUD & Device Locations UI

## Perubahan

- Menu **Organization Levels** menggunakan API `/api/v1/levels` untuk daftar, add, edit, delete, pagination, dan parent hierarchy.
- Menu **Device Locations** mempertahankan CRUD `/api/v1/locations` yang sudah ada; sekarang jelas sebagai lokasi pemasangan mesin.
- Form Add/Edit untuk kedua modul memiliki ukuran dan alignment tombol Cancel / Save yang sama, termasuk layar kecil.
- Tidak ada perubahan backend, schema, migration, atau authorization.

## Catatan izin

Akun `dev_ui_admin` memiliki `levels.read`, tetapi belum tentu memiliki `levels.create`, `levels.update`, atau `levels.delete`. API dapat mengembalikan 403 untuk mutasi; jangan menganggapnya bug UI atau melakukan bypass.

## Validasi

1. `npm run typecheck` dan `npm run build`.
2. Login dan buka **Organization Levels**; pastikan daftar tampil dan Edit/Cancel tidak menyimpan perubahan.
3. Buka **Device Locations**; daftar lokasi HandKey masih tersedia.
4. Periksa alignment tombol Cancel/Save di kedua modal (desktop dan mobile).
5. Uji mutasi hanya dengan akun yang berizin; catat 403 pada akun read-only.

## Batasan

- Keamanan organisasi masih mengandalkan location scope legacy sesuai R1; perubahan ini tidak mengubah model authorization.
- `level_no` adalah atribut model backend; struktur parent tidak otomatis mengubah nilainya.
