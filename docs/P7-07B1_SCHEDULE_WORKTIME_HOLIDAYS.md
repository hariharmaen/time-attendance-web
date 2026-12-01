# P7-07B.1 — Schedule Worktime Details, Holidays, Copy Next Day

Target: WEB only. Does not change Go API, MariaDB, authorization, or existing migrations.

- Schedule date rows show Worktime start/end, break and lunch, overnight/holiday-worktime flags, and safe HEX color marker.
- `GET /api/v1/holidays` uses a date range covering the current visible schedule detail page and the following day. National/other holiday badges are *informational*, not attendance decisions.
- `Copy next day` asks for confirmation, then creates a *single* next-day detail using the existing API. It never silently overwrites an existing date. Backend uniqueness/409 remains authoritative.
- On holiday API errors/403, existing schedule CRUD remains available but Copy next day is disabled to avoid missing a holiday warning.
- No bulk date-range operation: a backend batch/atomic contract should be agreed first.
- No delete-protection changes: related backend behavior needs a separate design/task.
- Holiday read requires `holidays.read` permission, in addition to previously granted `worktimes.read` and schedules permissions.

## Acceptance

1. Open Schedules -> Dates/Worktimes, verify 08:00–17:00 etc reflect Worktimes API exactly.
2. Compare Worktime label color with Worktimes master; custom/no-color supported.
3. Create a holiday on an existing schedule date through approved API/fixture: holiday label appears without changing worktime.
4. Copy next day: confirmation appears; on confirmation next date is created, earlier date unchanged.
5. If next date exists, backend must return conflict; no existing record overwritten.
6. If holiday API returns 403, show warning and disable Copy, but Edit/Add/Delete continue to work.
7. Build/typecheck; manual browser tests. Do not rerun database initialization or integration suites.

This patch is intended to apply against the P7-07B `SchedulesPage.tsx`. Review any locally modified file before applying; do not force the patch if it fails its preflight check.
