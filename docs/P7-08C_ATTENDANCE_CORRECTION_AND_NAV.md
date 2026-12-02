# P7-08C — Attendance Group + Manual Correction

## Navigation

Attendance becomes a collapsible sidebar group, matching Scheduling:
- Records (existing `Attendance` nav route)
- Manual Correction (new `Manual Correction` nav route)
- Exceptions (existing `Exceptions` nav route)

The existing page components, auth/session handling and route labels are preserved. No backend change.

## Manual correction API

- Fetch a single work date/employee via existing `GET /api/v1/reports/daily-attendance` with employee_id and date_from=date_to.
- The record MUST exist; no automatic attendance creation.
- Use `manual_revision` as `expected_revision`.
- POST `/api/v1/attendances/correct`, fields: employee_id, work_date, clock_in (nullable ISO instant), clock_out (nullable ISO instant), status, reason, expected_revision.
- Do NOT send work_minutes. Display backend-calculated/persisted work_minutes after success.
- HTTP 409: clear selected record and force new lookup. HTTP 401: existing unauthorized handler.
- Confirmation before mutation. No retries.
- Exception status is NOT automatically resolved.

## Acceptance

1. `npm run typecheck` and `npm run build`.
2. Sidebar Attendance expands/collapses, Records / Manual Correction / Exceptions navigation works.
3. Manual Correction: search an existing employee/date, check current revision, edit clock fields/status, add required reason, confirm. Verify backend response and refresh records.
4. Concurrent correction from two sessions: expect 409 and refresh-required behavior.
5. `attendances.correct` permission must be granted separately to the intended development role if needed.
6. Work minutes and late/early minutes reflect backend persistence and should not be fabricated in UI.

**Safety:** Runs only with existing API and MariaDB ta_dev; no Docker, migrations, or automatic seed. TypeScript build and Windows UI acceptance remain NOT RUN until user verifies.
