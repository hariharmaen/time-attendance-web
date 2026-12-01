# P7-06D — Employees Management (Frontend)

## Batas perubahan
- Hanya menu Employees, halaman CRUD, dan API client Employees. Tidak mengubah API, DB, migration, authentication, session handling, dashboard, atau data fixture.
- Organisasi karyawan ditentukan `employees.level_id -> levels.id`. Position dari `employees.position_id`.
- `locations` hanya lokasi perangkat. Field legacy `employees.location_id` **tidak disajikan sebagai pilihan organisasi**. Backend masih menggunakannya untuk authorization; transaksi yang gagal 403 harus dilaporkan, jangan bypass atau memperluas permission otomatis.
- Response standar Employees tidak berisi card_no, basic_salary, address, phone, mobile atau field sensitif lain; UI tidak mencoba membaca/mengedit field tersebut.
- `emp_code` tidak bisa diedit. Operasi Update mengirim whitelist, bukan salinan seluruh response.

## Kontrak
- `GET /api/v1/employees?page=&limit=20&level_id=&position_id=&status=`
- `POST /api/v1/employees` (create)
- `PUT /api/v1/employees/{id}` (partial whitelist)
- `DELETE /api/v1/employees/{id}`
- `GET /api/v1/levels`, `GET /api/v1/positions` untuk dropdown; seluruhnya Bearer JWT existing.
- Permission backend: `employees.read`, `employees.create`, `employees.update`, `employees.delete`. Semua mutasi tetap bergantung pada trusted location scope existing.

## Acceptance
1. `npm run typecheck` dan `npm run build` (frontend Windows).
2. Login sebagai dev_ui_admin -> Employees -> List tampil, filter Level, Position, Status; pagination.
3. Add satu employee DEV (kode unik), Edit name/level/position/status, Delete **hanya** record yang dibuat untuk pengujian; FK conflict ditampilkan.
4. Cek 401 -> Session Expired dan 403 -> pesan izin/scope; tanpa pengubahan JWT behavior.
5. Tombol Cancel / Save / Confirm delete sejajar, uji viewport desktop dan mobile.
6. Jangan menjalankan DB integration test, seed, migration, Docker, atau mengulang P7-04/P7-05 acceptance.

## Catatan
Build di mesin pembuat patch **NOT RUN** karena dependency React/Vite tidak tersedia secara offline. Tidak ada commit/push.
