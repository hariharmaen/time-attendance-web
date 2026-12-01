# P7-01 — Matrix Integrasi UI dan Backend

> Daftar ini berdasarkan milestone yang dilaporkan. Path/DTO final harus diverifikasi langsung dari `api/openapi.yaml` sebelum coding.

| UI | Sumber/backend | Status berdasarkan laporan | Catatan integrasi |
|---|---|---|---|
| Login | Auth login + Bearer | Aktif (P3) | Periksa DTO, expiry, refresh/logout availability; 429 rate limiting |
| Organization | Locations / Levels / Positions | Aktif (P2) | 401/403, pagination, FK 409, scope |
| Employees | Employees protected CRUD | Aktif (P3-02) | Standard response mengecualikan PII restricted/basic_salary |
| Worktimes | Protected Worktimes CRUD | Aktif (P2-05) | Overnight dan nullable level_id |
| Schedules | Schedules, Details, Employee Assignments | Aktif (P2-06) | Prevent overlap, approval swap terpisah |
| Attendance | Process, Reprocess, Correct | Aktif (P4) | Idempotency, manual revision, 409 manual protected |
| Raw Punch | POST raw-punches | Aktif (P4-01) | Ingestion hanya role/permission terotorisasi; detail/list belum dipastikan |
| Exceptions | List, Detail, Acknowledge, Resolve, Ignore | Aktif (P4-03) | Lifecycle dan location scope |
| Employee Reasons | Reasons categories/reasons/employee workflow | Aktif (P5-01) | Approval tidak otomatis mengubah attendance |
| Shift Swap | Request/approve/reject/cancel | Aktif (P5-02) | Approved swap tidak otomatis reprocess |
| Overtime | Draft/confirm/paid workflow | Aktif (P5-03) | Bukan payroll calculation |
| Holidays | Protected CRUD | Aktif (P5-04) | Hanya satu holiday per tanggal |
| Reporting | Lima report | Aktif (P6-02) | Filter/sort/page/DTO patuhi OpenAPI; summary persisted |
| Dashboard | KPI aggregation | Belum terkonfirmasi | Verifikasi reporting cukup atau perlu endpoint tambahan |
| Users & Roles management UI | Admin endpoints | Belum terkonfirmasi | Auth tables bukan bukti CRUD users/roles tersedia |
| Devices management UI | Devices endpoints | Belum terkonfirmasi | Raw punch ingestion bukan device CRUD |
| Audit viewer | Audit read endpoints | Belum terkonfirmasi | P3-03 menyediakan audit storage, belum bukti API baca |
| Export CSV/XLSX | Export endpoint | Belum terkonfirmasi | Jangan buat UI export aktif tanpa backend |
| My Profile / logout / refresh | Auth session endpoints | Belum terkonfirmasi | Jangan mengarang contract |

## Open items sebelum implementasi
1. Tinjau OpenAPI terbaru dan generate tipe TypeScript sesuai API nyata.
2. Tentukan model session yang benar (cookie vs Bearer token) setelah audit auth contract.
3. Konfirmasi apakah dashboard hanya memanfaatkan lima reporting endpoints atau memerlukan agregasi baru.
4. Konfirmasi stack final dan preferred visual direction sebelum membuat UI.
