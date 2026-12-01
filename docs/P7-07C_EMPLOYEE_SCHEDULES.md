# P7-07C — Employee Schedule Assignment

## Lingkup
Frontend WEB: list/pagination, filter employee/schedule/active_on, Add/Edit/Delete assignment, pilihan employee/schedule berdasarkan API existing. Tidak ada migration, Docker, seed, atau perubahan backend.

## Kontrak backend
- `GET /api/v1/employee-schedules?page=1&limit=20&employee_id=&schedule_id=&active_on=`
- `POST /api/v1/employee-schedules`
- `PUT /api/v1/employee-schedules/{id}`
- `DELETE /api/v1/employee-schedules/{id}`
- Payload: `employee_id`, `schedule_id`, `effective_from`, `effective_to` (nullable).

## Catatan
- Backend tetap menentukan authorization dan konflik rentang; 409 ditampilkan, tidak di-bypass.
- Nama employee dan schedule diambil dari endpoint read existing, tidak perlu input ID manual.
- Daftar lookup dibatasi 20 halaman (400 entri); aplikasi memberi peringatan jika terpotong. Untuk skala besar, perlu endpoint search khusus pada tahap berikutnya.
- `employees.location_id` masih digunakan authorization legacy; organisasi adalah `employees.level_id`.
- Tidak ada pengisian massal atau auto-generation detail, dan tidak ada pengubahan data attendance.

## Validasi
1. `npm run typecheck`; `npm run build`.
2. Periksa hak akses `employee-schedules` sesuai kode permission aktual di backend.
3. List, Add satu assignment development, Edit tanggal, Delete; cek 400/403/409 dan filter.
4. Cek refresh browser tetap login sesuai P7-04D.

Build Windows dan uji API live: NOT RUN sampai dikonfirmasi pengguna.
