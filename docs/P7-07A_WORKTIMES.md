# P7-07A — Worktimes CRUD (WEB)

API contract: `GET/POST /api/v1/worktimes`, `GET/PUT/DELETE /api/v1/worktimes/{id}`. Existing auth Bearer JWT is reused. Optional `level_id` associates a worktime with the employee organization hierarchy, not a device location.

## Installation (PowerShell 5.1)

```powershell
cd D:\Projects\me\time-attendance-web
Expand-Archive `
  -Path "$env:USERPROFILE\Downloads\TimeAttendance_Frontend_P7_07A_Worktimes_CRUD_Patch.zip" `
  -DestinationPath "." `
  -Force
powershell -ExecutionPolicy Bypass -File .\scripts\apply-p707a-worktimes.ps1
npm run typecheck
npm run build
```

Only the two new source files and this script/document are copied by archive extraction; existing `App.tsx` is modified by the idempotent script with explicit anchors. This avoids overwriting session persistence or CRUD alignment changes.

## Acceptance

- Log in, choose **Worktimes**, list and pagination should use backend.
- Create worktime with unique code, e.g. `DEVWT1`, with start `08:00`, end `17:00`, optional paired lunch times, break minutes, and optional level.
- Update this record; verify list reflects change; delete only that unreferenced test record.
- Check invalid time, incomplete lunch pair, negative break rejected. Verify API 403 when permissions missing; 409 for referenced record.
- API returns times as `HH:MM:SS`; browser time controls use `HH:MM` and convert on submit.
- **Do not** seed/reset `ta_dev`, run migrations, create DB or Docker containers, or repeat already passed tests.
- If missing worktimes permissions, inspect existing actual `worktimes.*` before granting; use least privilege in development.

## Scope

No backend/API/database modifications. Scheduling menu remains the existing placeholder; Worktimes is a dedicated navigation entry. Employee–device assignment is deferred because its CRUD endpoints are absent from the provided OpenAPI contract.

## Evidence

ZIP packaging and source inspection completed. Browser integration and local Windows build: NOT RUN; report actual results after running.
