# P7-08A.1 — Attendance Date Range Guard

- Scope: `src/features/attendance/AttendancePage.tsx` only; no changes to API/database or other CRUD pages.
- Prior behavior: default last 7 days (`localDate(-6)` to today) from browser timezone.
- New behavior: first day of current month through today, using `VITE_APP_TIMEZONE` if set, or `Asia/Jakarta` by default.
- A filter cannot be applied for a range longer than 31 inclusive calendar days, invalid dates or `from > to`. Refresh and pagination continue using the last accepted applied filters.
- The client guard is UI protection only. Backend report endpoints should independently bound date ranges, limit pagination and have appropriate indexes for large datasets. **Backend enforcement not implemented in this patch.**
- A 31-day limit means historical reports spanning more than 31 days must be queried in separate periods. There is no full-history initial query.

## Install

Extract ZIP to WEB root then run `powershell -ExecutionPolicy Bypass -File .\scripts\apply-p708a1-date-guard.ps1`.

## Acceptance

1. On opening Attendance, From is the first of the current month in configured timezone and To is today.
2. 31 inclusive days permitted (e.g. Jan 1–31); 32 days blocked locally with message and no new report request.
3. From later than To or invalid date blocked.
4. A valid custom historical period up to 31 days loads; changing filters resets page to 1.
5. Existing status filtering, refresh and read-only table preserved. Pagination remains NOT RUN until sufficient rows exist.
6. Windows typecheck/build/live acceptance NOT RUN in artifact environment.
