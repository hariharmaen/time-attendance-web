P7-07C.1 — Scoped UI layout hotfix

Targets:
- Employee Schedules filters Employee / Schedule / Active on
- Employee Schedules Add/Edit modal select and date fields
- Bulk Worktime Assignment From/To dates and dropdowns

No change to API, dates, payloads, auth, or application business logic.

From D:\Projects\me\time-attendance-web:
  powershell -ExecutionPolicy Bypass -File .\scripts\apply-p707c-form-layout-fix.ps1
  npm run typecheck
  npm run build

Script is idempotent and backs up EmployeeSchedulesPage.tsx once.
