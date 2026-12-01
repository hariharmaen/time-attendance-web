# R3 — Organization Level Filter (Frontend)

## Tujuan

Dashboard menggunakan `levels` sebagai organisasi, bukan `locations` (lokasi perangkat HandKey). Ini adalah patch frontend setelah backend reporting R1.

## Perubahan

- Pilihan organisasi dari `GET /api/v1/levels` dengan pagination dan JWT.
- Lima reporting client menerima `level_id`; Dashboard mengirim `level_id` untuk keempat laporan yang ditampilkan.
- Tabel absensi menggunakan `level_name` sebagai kolom **Organization Level**, bukan `location_name`.
- Metadata `location_*` pada tipe response tetap tersedia sementara untuk kompatibilitas, tetapi tidak digunakan sebagai label organisasi.
- Tidak mengubah login, expiry, reporting KPI, backend, database, migration atau data fixture.

## Batasan penting

1. Backend R1 **masih memaksakan authorization lokasi legacy (`employees.location_id`)**. Filter `level_id` hanya mempersempit data yang telah diizinkan berdasarkan scope legacy. Karena itu, label **All permitted levels** bukan berarti seluruh data organisasi tersedia. Perombakan scope memerlukan task terpisah.
2. `dev_ui_admin` sebelumnya memiliki 7 permission reporting + read lokasi/karyawan, **belum ada konfirmasi `levels.read`**. Bila endpoint levels mengembalikan HTTP 403, dropdown nonaktif dengan pesan permission; jangan menggantinya diam-diam dengan daftar lokasi perangkat. Grant `levels.read` memerlukan persetujuan khusus dan tidak termasuk patch ini.
3. R1 belum menjalankan integrasi database; perlakukan status pengujian live organisasi sebagai NOT RUN hingga dibuktikan.
4. Dataset P7-05C lama dibangun dengan lokasi perangkat; KPI split organisasi **tidak otomatis mengikuti** target lokasi 6/2.
5. `levels` yang memiliki parent tidak ditafsirkan otomatis sebagai agregasi descendant. Filter mengikuti `employees.level_id` sesuai semantik backend R1.

## Cara memasang

Ekstrak ZIP ke `D:\Projects\me\time-attendance-web`. Backend API harus menjalankan source R1 terbaru (restart bila masih proses lama). Jalankan `npm run typecheck`, `npm run build`, kemudian `npm run dev`.

## Acceptance

- Login seperti sebelumnya.
- Network `GET /api/v1/levels` -> 200 jika permission sesuai, atau 403 dengan pesan yang jelas.
- Pilih level: keempat request reporting yang dipakai Dashboard menyertakan `level_id=<ID>`.
- Pilih All permitted levels: request reporting tidak membawa `level_id`.
- Tabel menunjukkan `level_name`, kosong jika null.
- Jika request 401, handling session expiration existing tetap bekerja.
- Tidak ada request baru ke lokasi perangkat dari halaman Dashboard.
- Uji filter organisasi live serta regresi authorized scope sebelum menyatakan R3 PASS secara end-to-end.
