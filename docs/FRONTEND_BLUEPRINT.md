# P7-01 — Blueprint UI/UX Time Attendance

## Tujuan
Web admin responsif untuk operasional HR, atasan/pemberi persetujuan, administrator, dan pengguna dengan akses terbatas. Fokus pada pencarian data cepat, approval jelas, keterlacakan koreksi, serta permission dan location scope.

## Arahan visual
- Tampilan enterprise terang, navigasi sisi kiri yang bisa dilipat, topbar pencarian/konteks lokasi/pengguna.
- Gunakan typography rapi, spacing konsisten, warna status bermakna (success, warning, error), bukan dekorasi.
- Desktop-first untuk tabel kompleks, tetap responsif di tablet/ponsel dengan kolom prioritas dan detail drawer.
- Gunakan satu komponen table filter-pagination/sort reusable, satu pola form modal/drawer, toast, empty/loading/error/forbidden states.

## Information architecture (usulan)
1. Dashboard — ringkasan KPI. **Gap:** pastikan endpoint agregasi/dashboard, atau susun dari reporting API dengan batas scope.
2. People — Employees; Organization (Locations, Levels, Positions).
3. Scheduling — Worktimes; Schedules; Employee Assignments; Shift Swap.
4. Attendance — Records; Exceptions; Manual Correction; Raw Punch (opsional untuk peran berizin).
5. Operations — Employee Reasons; Overtime; Holidays.
6. Reports — Daily, Employee History, Range Summary, Exception Summary, Overtime Recap.
7. Administration — Users/Roles, Devices, Audit (hanya bila endpoint dan permission tersedia).

## Layar prioritas P7/P8
### Login
- Email/username + password sesuai DTO backend, show/hide password, loading, invalid credentials, rate-limited (429 + Retry-After), session expired.
- Jangan mengarang endpoint refresh/logout. Verifikasi kontrak auth.

### App Shell
- Sidebar desktop collapsible; mobile drawer; topbar lokasi/scope yang diperbolehkan, page title, user menu.
- Protected route, skeleton, 401 redirect/auth reset, 403 access denied, 429 retry notice, 5xx failure.

### Dashboard
- KPI: present, absent, late, incomplete, exceptions pending; kartu KPI hanya jika sumber perhitungan/endpoint sudah terverifikasi.
- Default filter: work_date, location scope. Link ke tabel rinci.

### Employees
- Tabel: employee code, name hanya bila DTO/permission mengizinkan, level, location, position, status.
- Tambah/edit via field whitelist P2-04; jangan tampilkan basic_salary/restricted PII.
- Server-side pagination, keyword filter, 403 dan konflik FK.

### Attendance
- Filter work_date, location, status, employee; rincian schedule vs punch, status, shift overnight.
- Aksi Process, Reprocess, Correct dibatasi permission; koreksi manual wajib reason dan revision, tangani 409 conflict dengan reload.
- Jangan reinterpretasi status raw punch menjadi attendance secara lokal.

### Exceptions
- State open/acknowledged/resolved/ignored, filter, detail, aksi sesuai state; 409 transition conflict.

### Scheduling
- Kalender/tabel schedule detail; effective date assignment, validasi overlap; approved shift swap tidak memicu reprocessing otomatis.

### Reporting
- Lima report P6-02 dengan date range, location scope, sorting dan pagination sesuai OpenAPI.
- Jangan menampilkan tombol export aktif sebelum backend menyediakan endpoint export yang terverifikasi.

## Permission UX
- Backend wajib memverifikasi setiap request. UI hanya menampilkan menu/tombol berdasarkan permission yang tersedia secara tepercaya.
- Jika belum ada endpoint untuk membaca profil/permission efektif, tampilkan shell aman dan catat gap; jangan parsing role dari header yang bisa dipalsukan.
- Data lintas lokasi dan field sensitif tidak boleh disatukan di client untuk kemudian difilter; query harus terscope di server.

## Komponen lintas modul
- AppLayout, PageHeader, PermissionGate, LocationFilter, DataTable, DateRangeFilter, StatusBadge, ConfirmDialog, FormField, ErrorState, EmptyState, LoadingSkeleton, AuditTimeline.
- Reuse tanpa membuat abstraction berlebihan pada tahap awal.

## Acceptance P7-01
- Halaman prioritas dan navigation map terdokumentasi.
- Matrix UI→backend dan gap tersedia.
- Kebijakan security/privacy di UI jelas.
- Seluruh fitur yang belum punya endpoint tidak diklaim siap.
- Tidak ada frontend build atau test yang diklaim lulus.
