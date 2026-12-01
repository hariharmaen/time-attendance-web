# P7-05B — Live Reporting Dashboard

## Tujuan

Mengganti **Dashboard setelah login** dengan reporting API yang sudah disiapkan pada P7-05A. Tampilan **View dashboard design** tetap mode preview ilustratif dan diberi label DEMO DATA. Login, sign out, JWT in-memory, dan session-expiry notice P7-04B/C tidak diubah.

## File patch

- `src/App.tsx`: gunakan `LiveDashboard` hanya untuk sesi terautentikasi; tangani HTTP 401 dengan mengakhiri sesi dan menampilkan pesan session expired.
- `src/features/reporting/LiveDashboard.tsx`: komponen read-only, filter tanggal dan location ID, KPI, rekapan dan tabel terpaginasikan.
- `src/styles.css`: tambahan styling mengikuti kartu dan palet existing.

Patch **mengasumsikan P7-05A sudah terpasang**, termasuk `src/features/reporting/reporting.ts` dan perubahan `src/lib/api/client.ts`.

## Endpoint live yang dipanggil

1. `GET /api/v1/reports/daily-attendance` — tanggal dipilih, pagination 20, KPI attendance dan tabel.
2. `GET /api/v1/reports/date-range-summary` — 7 hari inklusif sampai tanggal dipilih; summary seluruh filtered set.
3. `GET /api/v1/reports/exception-summary` — tanggal dipilih; KPI open exceptions dan rekap.
4. `GET /api/v1/reports/overtime-recap` — tanggal dipilih; rekap overtime administratif.

Endpoint kelima `employee-history` tetap **tersedia dalam client P7-05A** dan tidak dipanggil karena memerlukan `employee_id` spesifik; nantinya digunakan pada halaman detail karyawan.

## Semantik data

- **Attendance records** = `daily.summary.record_count`, bukan total karyawan terschedule.
- **Present records** = `daily.summary.present_count`.
- **Late minutes** = `daily.summary.total_late_minutes`, **bukan** jumlah karyawan terlambat.
- **Open exceptions** = `exception.summary.open_count`.
- **Seven-day employee count** = karyawan yang memiliki record reporting, bukan seluruh karyawan pada master data.
- **Overtime minutes** dari laporan lembur administratif, bukan `attendance.overtime_minutes` dan bukan payroll.
- Hari tanpa attendance persisted tidak otomatis ditandai absent.
- Search tabel hanya untuk halaman aktif; pagination dijalankan oleh backend.
- Filter lokasi tahap ini berupa ID numerik opsional, karena dropdown daftar lokasi memerlukan integrasi master-data API tersendiri.

## HTTP/session handling

- `401`: sesi in-memory dibersihkan dan UI diarahkan ke Login dengan notifikasi session expired. Berlaku juga untuk revoked token.
- `403`: akses ditolak di Dashboard, tidak logout.
- `400`, `429`, `5xx`, network atau timeout: pesan error; retry manual via Refresh reports.
- Semua empat request memakai `AbortController` untuk menghindari stale response setelah perubahan filter, logout, atau unmount.
- Saat loading/error, data filter sebelumnya tidak ditampilkan seolah-olah data filter baru.
- Tidak ada data demo atau hardcoded fallback dalam sesi login.

## Validasi di Windows

```powershell
cd D:\Projects\me\time-attendance-web
npm run typecheck
npm run build
npm run dev
```

Acceptance live:

1. Login menggunakan `dev_ui_admin`; Developer Tools > Network menampilkan 4 request `/api/v1/reports/*` dengan Bearer auth melalui proxy Vite.
2. Jika `ta_dev` belum memiliki attendance, Dashboard menampilkan nilai `0` dari summary dan empty state, bukan contoh Andi/Siti.
3. Tanggal atau location ID diubah: request dan hasil berubah sesuai filter.
4. HTTP 401 mengarahkan ke Login; 403 menampilkan error tanpa logout; request gagal tidak memunculkan angka demo.
5. Logout dan session expiry yang sebelumnya PASS tetap berjalan.

**Evidence:** source patch disiapkan, tetapi build pada checkout lokal dan request API ke MariaDB localhost pengguna **NOT RUN**. Jangan nyatakan P7-05B PASS sebelum acceptance di atas dijalankan.
