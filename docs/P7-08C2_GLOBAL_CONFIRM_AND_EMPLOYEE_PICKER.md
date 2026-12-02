# P7-08C.2 — Attendance UI / shared confirmation

## Scope
- Replaces native browser `window.confirm` in Manual Correction with the shared, accessible, branded `confirmDialog` component.
- Uses Employees API to select employee by **code and name**, not by internal numeric ID.
- Employs **server-side pagination**, 20 employees per page; it does not download all employees or promise global name search.
- Aligns Cancel and Confirm correction buttons; maintains responsive layout.
- Shared dialog component is available for other modules. Existing modules with custom React confirmation dialogs are not overwritten.
- Script warns about any remaining native `confirm`, `alert` and `prompt` calls in `src`. If a warning appears, adapt those handlers rather than altering browser global functions.

## Backend contract
No API changes. `employee_id` remains numeric internally, picked from the Employees API response. Manual correction uses existing `expected_revision`, `status`, `reason`, and timestamps; `work_minutes` is read back from the backend.

## Apply
From the WEB root, extract ZIP preserving paths, then run:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\apply-p708c2-ui-dialog.ps1
npm run typecheck
npm run build
git diff --check
```

## Acceptance
- Open Attendance / Manual Correction: choose `EMP_CODE — Employee Name`, switch employee pages if needed, choose date, Find record.
- Cancel and Confirm are side by side at desktop widths and aligned on mobile.
- Confirm correction opens custom modal with Cancel / Save correction. Escape and background cancel.
- Cancel does not write to database; confirm does, with existing revision and audit checks.
- Verify other workflows unaffected. Audit script should show zero native-dialog calls or list remaining sites.

Do not alter backend, MariaDB, migrations, or previously passed tests. Build and live tests: NOT RUN at packaging time.
