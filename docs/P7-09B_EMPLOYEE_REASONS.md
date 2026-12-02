# P7-09B — Employee Reasons (List, Detail, Create)

- Backend source: P5-01 `GET /api/v1/employee-reasons`, `GET /api/v1/employee-reasons/{id}`, `POST /api/v1/employee-reasons`; protected by `employee_reasons.read` and `.create`.
- Server-side pagination (20 items) and filters for status, reason_code, date_from and date_to; scope handled exclusively by backend.
- Create uses active Reasons (`reasons.read`) and paginated employee directory (`employees.read`). Picker shows employee code/name; it does not require the operator to type database ID.
- The current backend does not support server-side employee code search on the employee directory, and employee reason response does not include employee code/name. The UI does **not** pretend it can search all employees or display joined identities. Detail loads the selected employee **on demand** with an independent `GET /employees/{id}`; if unavailable, identity is not shown. No per-row N+1 fetch.
- Date and optional HH:MM time range are validated; on submit HH:MM:SS is transmitted. Status always starts `pending` from backend; client sends neither status nor audit actor.
- `P7-09C` Approve/Reject deliberately not included in this patch. No backend/database/migration changes; does not alter attendance, exceptions or payroll.
- Permissions for acceptance: `employee_reasons.read`, `employee_reasons.create`, `reasons.read`, `employees.read`.
- Test: API read, empty state, filter, pagination, employee picker across pages, create (full/partial day), detail, 403/404, 400 invalid times. No live acceptance executed by patch author.
