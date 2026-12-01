# P7-05D — Live Dashboard Integration Acceptance

## Tujuan dan baseline

Pengujian **read-only** dari frontend React/Vite ke backend Go dengan MariaDB persisten `ta_dev`. Tidak menjalankan seed ulang, migration, integration-test fixture, cleanup, atau perubahan permission. P7-05C telah teramati PASS pada tanggal `2026-11-30`: KPI `8 / 5 / 30 / 2`, overtime `2 / 135`.

Syarat: API `http://127.0.0.1:8080`, Vite `http://127.0.0.1:5173`, user `dev_ui_admin` sudah login. Jika perlu refresh data, klik **Refresh reports** (jangan refresh tab browser karena sesi in-memory hilang). React StrictMode dapat membatalkan batch request pertama di development; nilai HTTP dan respons dinilai dari batch request terakhir, bukan ikon merah saja.

## A. Temukan Location ID aktual (hanya SELECT)

PowerShell:

```powershell
$MariaDB = 'C:\Server\MariaDB11.8\bin\mariadb.exe'
& $MariaDB -h 127.0.0.1 -P 3306 -u root -p ta_dev -e "SELECT id, code, name FROM locations WHERE code IN ('P7C-LOC-A','P7C-LOC-B') ORDER BY code;"
```

Catat ID `P7C-LOC-A` (Jakarta) dan `P7C-LOC-B` (Bandung). Jangan mengasumsikan ID 1/2. Pada seluruh skenario gunakan `Work date = 2026-11-30` kecuali dinyatakan berbeda.

## B. Matriks expected Dashboard berdasarkan source fixture P7-05C

KPI: `Attendance records`, `Present records`, `Late minutes`, `Open exceptions`.

| Filter lokasi | Attendance | Present | Late (menit) | Open exceptions | All exceptions | Acknowledged | Overtime records | Overtime actual minutes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Kosong (all) | 8 | 5 | 30 | 2 | 3 | 1 | 2 | 135 |
| ID `P7C-LOC-A` | 6 | 5 | 30 | 1 | 2 | 1 | 2 | 135 |
| ID `P7C-LOC-B` | 2 | 0 | 0 | 1 | 1 | 0 | 0 | 0 |
| ID positif tidak ada, misalnya `99999999` | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Tabel attendance tanggal 30 November: semua lokasi = 8 baris; lokasi A = 6 baris; lokasi B = 2 baris. Tidak boleh terjadi kebocoran record dari lokasi lain. Angka berlaku selama fixture tidak dimutasi dan tidak ada record non-fixture pada rentang/filter yang sama.

### Seven-day summary untuk `2026-11-24` s.d. `2026-11-30`

| Filter lokasi | Records | Employees with records | Present | Absent | Incomplete | Leave |
|---|---:|---:|---:|---:|---:|---:|
| Semua | 11 | 10 | 7 | 2 | 1 | 1 |
| A | 7 | 6 | 5 | 2 | 0 | 0 |
| B | 4 | 4 | 2 | 0 | 1 | 1 |

Catatan: UI sekarang menampilkan subset KPI seven-day; tidak wajib ada kartu `Leave` atau `Records` jika memang belum dirancang. Buktikan nilai yang tersedia saja dan hindari membuat angka baru dari asumsi.

## C. Tanggal dan interaksi

1. `Work date = 2026-11-30`, lokasi kosong → baris 1 matriks B.
2. Pilih ID A → angka baris A; URL request di Network menyertakan `location_id=<ID A>`.
3. Pilih ID B → angka baris B; request terbaru `HTTP 200`.
4. Kosongkan Location ID → semua lokasi kembali.
5. `Work date = 2026-11-29`, lokasi kosong → attendance `3`, present `2`, late `0`, open exceptions `0`, overtime `0`. Rentang 7 harinya berubah menjadi `2026-11-23` s.d. `2026-11-29`; nilai seven-day tidak sama dengan rekap 30 November.
6. `Work date = 2026-11-28` → attendance dan operasi pada tanggal itu `0`, tabel empty state, tidak menampilkan sisa data tanggal sebelumnya.
7. Location ID tidak valid (`abc`, `0`, `-1`) → validasi form/error lokal; tidak boleh menampilkan data lokasi sebelumnya sebagai data baru.
8. Gunakan tombol `Refresh reports` dan pencarian pada halaman tabel; status UI tetap konsisten dengan filter terpilih.

## D. Pagination dan pencarian: batas bukti

Fixture hanya membuat **8 attendance di tanggal utama**, sedangkan LiveDashboard memakai `limit=20`. Jadi **pagination halaman kedua tidak dapat diuji melalui UI dengan fixture sekarang**. Jangan menambah record atau mengubah seeder hanya agar ada page 2.

Yang bisa diverifikasi tanpa mutasi:
- Tabel menunjukkan 8 dari total 8 pada filter semua lokasi; filter lokasi menjadi 6 atau 2.
- Pencarian berlabel **Search current page** hanya mencari 20 record yang sedang dimuat, bukan seluruh database.
- Jika kebutuhan acceptance mensyaratkan paging backend, lakukan pemeriksaan API `GET /api/v1/reports/daily-attendance?date_from=2026-11-30&date_to=2026-11-30&page=2&limit=2&sort=employee_asc` dengan JWT valid melalui sesi pengujian tersendiri; total tetap 8, hasil page=2 berisi 2 record. Jangan menyalin token ke log/chat, atau menganggap ini menguji kontrol pagination UI.

## E. Security dan error handling

- Empat endpoint reporting di Chrome Network (`daily-attendance`, `date-range-summary`, `exception-summary`, `overtime-recap`) pada **batch terakhir** harus `HTTP 200`; data harus sesuai filter.
- JWT kedaluwarsa → halaman Login dengan *Your session has expired. Please sign in again.* sudah PASS pada P7-04C; tidak perlu menunggu lagi kecuali ada perubahan kode auth.
- 403 permission-denied belum bisa dibuktikan dengan `dev_ui_admin` yang punya tujuh permission. Membutuhkan akun read-only terbatas tersendiri yang dibuat secara aman; **NOT RUN** sampai akun tersedia. Jangan memodifikasi permission admin yang sudah bekerja.
- Koneksi backend sengaja dimatikan untuk menguji network-error hanya bila aman secara operasional; tidak wajib pada acceptance data/filter dan jangan dianggap PASS tanpa pengujian.
- Dokumentasikan bahwa Chrome Network dapat memperlihatkan request awal dibatalkan oleh StrictMode; tidak membuktikan error server tanpa HTTP status.

## F. Catatan evidence dan keputusan

Isi setelah pengujian:

| Case | Aktual | Status (PASS/FAIL/NOT RUN) |
|---|---|---|
| P7D-01 — All locations 2026-11-30 | | |
| P7D-02 — Location A | | |
| P7D-03 — Location B | | |
| P7D-04 — Nonexistent positive location | | |
| P7D-05 — Previous day 2026-11-29 | | |
| P7D-06 — Empty date 2026-11-28 | | |
| P7D-07 — Invalid Location ID | | |
| P7D-08 — Refresh and current-page search | | |
| P7D-09 — Reporting API HTTP 200 (last batch) | | |
| P7D-10 — UI page 2 | | NOT RUN — fixture 8, limit 20 |
| P7D-11 — API page 2 limit 2 | | NOT RUN |
| P7D-12 — HTTP 403 UI | | NOT RUN — restricted user unavailable |
| P7D-13 — Network error UI | | NOT RUN |

**Gate P7-05D inti:** D-01 s.d. D-09 PASS. Tandai keterbatasan D-10 s.d. D-13 dengan jujur; jangan mengklaim pengujian yang belum dilakukan. Tidak perlu mengulang P7-04B/C dan P7-05C yang sudah PASS.
