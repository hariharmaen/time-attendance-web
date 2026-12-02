# P7-08C.3 — Employee code entry and correction-conflict diagnosis

- Employee Code is an editable text field. The application resolves it to the internal employee primary key using authorized, paged `/api/v1/employees` reads, then calls existing reporting and correction APIs. It does not allow users to type DB row IDs. Scans occur only on Find, not during initial page render. This is a bounded interim fallback: up to 50 pages of 20 employees, with 4 concurrent requests per batch. A protected server-side lookup by `emp_code` is preferable for production scale. Do not assume unsupported `emp_code` filter exists in current API.
- HTTP 409 on correction is **not necessarily** a stale revision. The backend contract also rejects `source=import`. The UI shows record source and does not submit imported-record corrections. A genuine stale-revision 409 clears the edit form to prevent overwriting other changes.
- To diagnose an existing development record, execute this **read-only** SQL in `ta_dev`:
  ```sql
  SELECT e.emp_code, a.work_date, a.source, a.revision, a.status, a.clock_in, a.clock_out
  FROM attendances a
  JOIN employees e ON e.id=a.employee_id
  WHERE e.emp_code='P7C-E007' AND a.work_date='2026-11-30';
  ```
- If `source=import`, a future backend decision is needed before enabling correction. Do not directly edit the database or bypass optimistic concurrency.
- `work_minutes` is not accepted as a correction field; preserve server calculation.
- Existing shared confirmation dialog, CSS, sidebar, and other CRUD modules remain unchanged.
- Acceptance: type `P7C-E007`; Find; verify exact employee and date; verify source; use a `device` attendance for correction acceptance. Do not claim correction PASS until HTTP 200 plus revision increment and audit are verified.
