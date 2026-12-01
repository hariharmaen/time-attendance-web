# ROADMAP — Time Attendance Frontend

> Status awal: perencanaan. Belum ada implementasi ataupun pengujian frontend yang diklaim PASS.

## P7 — Fondasi Frontend & UI/UX
- [x] P7-01: Blueprint UI, persona pengguna, navigasi, permission matrix, rancangan komponen, API gap mapping.
- [x] P7-02: Tentukan stack final dan bootstrap frontend repository (React + TypeScript + Vite direkomendasikan, belum diputuskan).
- [x] P7-03: Baseline design tokens, komponen umum, perbaikan responsif & keyboard (source disiapkan; QA browser/build menunggu validasi).
- [ ] P7-04: Login, auth lifecycle, route guards dan akses berbasis permission; rancang penyimpanan token sesuai kontrak backend.
- [ ] P7-05: Integrasi API client terketik dari OpenAPI, error/timeout handling, smoke tests.

## P8 — Modul Operasional Frontend
- [ ] P8-01: Locations, Levels, Positions, Employees.
- [ ] P8-02: Worktimes, Schedules, Employee Assignments.
- [ ] P8-03: Attendance, Exceptions, Reprocessing, Manual Correction.
- [ ] P8-04: Employee Reasons, Shift Swap, Overtime, Holidays.
- [ ] P8-05: Reporting dan export bila backend tersedia; jangan anggap CSV/XLSX sudah ada.
- [ ] P8-06: User/role management dan device management hanya setelah endpoint backend dikonfirmasi/diimplementasikan.

## P9 — Full-stack Validation dan UAT
- [ ] Uji end-to-end skenario HR/admin/supervisor, lokasi, izin, shift malam, audit, dan session.
- [ ] Uji accessibility, responsivitas, error state, dan browser.
- [ ] Uji keamanan client dan minimisasi PII.

## P10 — Production Release
- [ ] Build/deploy frontend, environment config, HTTPS, monitoring, rollback, user guide, dan go-live checklist.

## Ketergantungan
- Backend P0–P5 selesai menurut laporan pengujian; P6-01–P6-03 selesai, GitHub Actions run 46339426494 sukses.
- P6-04 sampai P6-06 belum dikonfirmasi selesai.
- Backend OpenAPI menjadi sumber rincian endpoint resmi; identitas route harus dicek saat source tersedia.

## P7-04 checkpoint
- P7-04A API foundation prepared; login NOT connected.
- P7-04B real authentication is blocked on verified backend OpenAPI auth contract.


- P7-04B Auth: source implemented, local browser integration validation pending.
- P7-05: authenticated reporting API integration with permission-safe UI and invalidation.
