# P7-05A — Live Reporting API Client

## Scope

Implementasi **client read-only** untuk lima endpoint reporting P6-02. Belum mengaktifkan fetch di Dashboard, belum mengganti data demo, dan belum menambah menu. Tetap menggunakan autentikasi in-memory P7-04B/C.

## Patch

- `src/lib/api/client.ts`: menambah opsi `query?: URLSearchParams`; path tetap harus absolut API-relative, tanpa tanda `?`, `#`, atau backslash. Mempertahankan error handling 401/403/429, timeout, abort, dan credentials omit.
- `src/features/reporting/reporting.ts` (baru): DTO TypeScript, validasi filter, dan wrapper lima GET reporting dengan Bearer JWT.

Kontrak disalin dari backend `api/openapi.yaml` (path `/api/v1/reports/*`, schemas `*ReportResponse`), bukan asumsi.

| Method frontend | Path | Input wajib |
|---|---|---|
| `reportingApi.dailyAttendance` | `GET /api/v1/reports/daily-attendance` | `date_from`, `date_to` |
| `reportingApi.employeeHistory` | `GET /api/v1/reports/employee-history` | tanggal + `employee_id` |
| `reportingApi.dateRangeSummary` | `GET /api/v1/reports/date-range-summary` | tanggal |
| `reportingApi.exceptionSummary` | `GET /api/v1/reports/exception-summary` | tanggal |
| `reportingApi.overtimeRecap` | `GET /api/v1/reports/overtime-recap` | tanggal |

Semua filter tanggal menggunakan tanggal kalender `YYYY-MM-DD` inklusif menurut `APP_TIMEZONE` backend. Opsional `employee_id`, `location_id`, `page`, `limit` (1..100), `status`, `sort` mengikuti tipe method masing-masing. Query dibangun dengan `URLSearchParams`; tidak ada concatenation query mentah.

Response: `data` (baris halaman), `summary` (agregat **seluruh filtered set**, bukan sekadar halaman), `meta` (pagination). Jangan menginterpretasi `employee_count` sebagai seluruh jumlah karyawan terdaftar: hanya yang muncul dalam persisted reporting set. Empty database harus menampilkan empty/0 secara jujur nanti pada P7-05B.

## Contoh pemanggilan untuk developer (belum terpasang di UI)

```ts
const controller = new AbortController();
const report = await reportingApi.dailyAttendance(session, {
  date_from: '2026-11-30',
  date_to: '2026-11-30',
  page: 1,
  limit: 20,
}, controller.signal);
// report.data: rows of the requested page; report.summary: totals for all filters
controller.abort(); // saat komponen unmount / filter berubah
```

`session` harus berasal dari `signIn`, bukan token dari localStorage. **Jangan log JWT, simpan ke storage, atau mengirimnya ke domain lain**. Filter lokasi hanya mempersempit trusted scope dari backend.

## HTTP handling saat integrasi UI P7-05B

- 200: tampilkan real data, termasuk empty state bila data kosong.
- 401: bersihkan sesi React, arahkan ke Login, tampilkan notice expired/invalid; backend authoritative, termasuk revocation sebelum TTL.
- 403: tampilkan akses ditolak tanpa logout.
- 400: kesalahan filter, jangan fallback ke data demo.
- 429/5xx/network/timeout: tampilkan pesan sesuai `ApiError` dan opsi retry manual, tanpa auto retry.
- Abort: request yang dibatalkan tidak boleh menimpa hasil filter baru.

## Acceptance dan batasan

- Patch disalin ke **frontend** `D:\Projects\me\time-attendance-web`, bukan backend.
- Jalankan `npm run typecheck` dan `npm run build`.
- P7-05A menambah transport dan DTO saja. Endpoint live **NOT RUN** sampai P7-05B dipasang ke UI.
- P7-04B/C yang sudah PASS tidak dimodifikasi: timer idle logout dan session-expired notice tetap existing.
- Tidak mengubah migrations, database, atau akun development.
