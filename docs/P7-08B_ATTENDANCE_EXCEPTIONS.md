# P7-08B — Attendance Exceptions

Frontend-only integration using existing protected backend endpoints:
- `GET /api/v1/attendance-exceptions` — server-side pagination, status/type/date/employee filters
- `GET /api/v1/attendance-exceptions/{id}` — details
- `POST /api/v1/attendance-exceptions/{id}/acknowledge`
- `POST /api/v1/attendance-exceptions/{id}/resolve` — `resolution_type`, optional `resolution_note`
- `POST /api/v1/attendance-exceptions/{id}/ignore` — optional `resolution_note`

Permissions: `attendance_exceptions.read`, `.acknowledge`, `.resolve`, `.ignore`.

Initial status filter is **Open** (no unbounded date-range load, page size 20). Exact work date filter matches backend contract (the API does not offer date_from/date_to). Employee ID filter deliberately uses an ID field because the exception DTO does not provide employee names. No fake names, no extra employee API calls.

Resolve and Ignore change exception lifecycle state but do **not** correct attendance or punch values. Concurrent/invalid transitions return HTTP 409.

## Install

Run from `D:\Projects\me\time-attendance-web` after unzipping into WEB root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\apply-p708b-exceptions.ps1
npm run typecheck
npm run build
git diff --check
```

## Acceptance

1. Exceptions sidebar opens page; Open filter is default. Check `GET` response and server-side 20 item paging.
2. Filter Status/Type/Work date/Employee ID; invalid employee ID is rejected before API request.
3. Details shows only fields returned by backend (no raw punch payload).
4. Acknowledge existing Open exception; verify status moves to Acknowledged.
5. Resolve an eligible exception with resolution type, and Ignore an eligible exception. These are **mutations to DEV data**; only test on a development fixture you intend to modify.
6. Invalid transition returns 409 with informative message; auth expiry 401 redirects through existing session handler; 403 shows access error.
7. Check sidebar, Attendance, Scheduling, CRUD and session persistence unchanged.

Do not run migration, Docker, seed, or database resets. No backend source modification.
