# P7-07B.3 — Bulk Worktime Assignment and DELETE conflict

**Target:** frontend WEB only (`D:\Projects\me\time-attendance-web`). Backend API, migrations, Docker, MariaDB `ta_dev` remain untouched.

## Features
- Worktime/date filter: range 1–31 calendar days, weekday selection, selected worktime.
- Preview fetches **all** schedule detail pages and Holidays for the chosen date range; never relies on currently visible page only.
- Existing schedule dates always skipped; holiday dates skipped by default. Uncheck Skip holidays for explicitly including them.
- Commit re-checks the preview against current server data before writing. Remaining race-condition conflicts are handled by HTTP 409.
- **Non-atomic:** each new date is created using the existing POST schedule detail endpoint. If a write fails, previous writes remain. Stops immediately, reports number saved and asks to refresh/review before retry. No silent overwrite.
- DELETE Schedule HTTP 409 gets a specific explanation without changing generic duplicate-date conflicts.

## Install (PowerShell 5.1)
```powershell
cd D:\Projects\me\time-attendance-web
Expand-Archive `
  -Path "$env:USERPROFILE\Downloads\TimeAttendance_Frontend_P7_07B3_Bulk_Assignment_Patch.zip" `
  -DestinationPath "." `
  -Force

git apply --check .\patches\P7-07B3-bulk-schedule.patch
if ($LASTEXITCODE -ne 0) { throw 'Patch mismatch. Do not force; inspect SchedulesPage.tsx.' }
git apply .\patches\P7-07B3-bulk-schedule.patch
if ($LASTEXITCODE -ne 0) { throw 'Patch failed.' }

powershell -ExecutionPolicy Bypass -File .\scripts\apply-p707b3-style.ps1
npm run typecheck
npm run build
```

## Acceptance
1. Existing Dates/Worktimes, holidays and Copy next day still work.
2. Bulk range 2026-12-01 to 2026-12-07, select Mon–Fri: preview five dates minus existing/holidays.
3. Verify preview; Confirm creates only dates shown, no overwrite.
4. Repeat same range: 0 to add, duplicates skipped.
5. Uncheck Skip holidays: preview shows them included; requires explicit confirmation.
6. DELETE existing Schedule with details -> HTTP 409 and specific UI message.
7. Test an invalid range >31 days: no write requests.

## Scope and limitations
This deliberately does **not** add an atomic backend batch endpoint, replace existing assignments or modify holidays. A future backend batch API should be designed for large-scale operational workloads. Browser implementation/build and live API acceptance are NOT RUN in the packaging environment.
