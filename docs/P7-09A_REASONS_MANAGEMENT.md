# P7-09A — Reasons Management

Implementasi frontend berdasarkan source backend P5-01 pada ZIP 2026-12-02.

- Menu: Reasons (authenticated workspace).
- Endpoint: `GET/POST /api/v1/reasons`, `PUT/DELETE /api/v1/reasons/{code}`; referensi `GET /api/v1/reason-categories`.
- Data: `code` (maksimal 10), `name` (maksimal 60), `category_code` nullable (maksimal 20), `is_active` boolean.
- Filter server-side `category_code`, `is_active`; paginasi server-side ukuran 20.
- Hak akses: `reasons.read/create/update/delete`; kategori `reason_categories.read` (opsional, kode manual tersedia jika forbidden).
- Delete memakai confirmation dialog existing; backend mempertahankan FK conflict 409.
- Tidak ada endpoint/kebijakan backend baru, migration, atau akses ke `ta_dev`.
- Tidak menyentuh Employee Reasons dan approval (tahap P7-09B/C).
- Acceptance lokal masih perlu: `npm run typecheck`, `npm run build`, UI dengan role berizin, test 403/409, pagination jika data cukup.
