# P7-08B.2B — Exception Resolved by user display

This patch is **frontend-only**, and must be applied **after P7-08B.1B**. It adds the nullable `resolved_by_name` type to the Exceptions API client and displays the backend-provided username in the Exception Details dialog instead of the legacy actor ID. An unresolved exception shows `—`; a legacy/unresolvable actor shows `Unknown user`. Existing `resolved_by` remains in the API contract for compatibility and is not displayed as a primary key.

## Backend dependency

The running backend must include P7-08B.2A, returning `resolved_by_name` in list, detail and lifecycle responses. Restart the old API process (only after verifying its PID) if it has not been restarted since the API changes. No schema changes or migrations are required.

## Apply in Windows PowerShell

```powershell
cd D:\Projects\me\time-attendance-web
Expand-Archive -Path "$env:USERPROFILE\Downloads\TimeAttendance_WEB_P7_08B2B_Resolver_Display.zip" -DestinationPath "." -Force
git apply --check .\patches\P7-08B2B-exception-resolver-name.patch
if ($LASTEXITCODE -ne 0) { throw "Patch not compatible; stop." }
git apply .\patches\P7-08B2B-exception-resolver-name.patch
if ($LASTEXITCODE -ne 0) { throw "Patch failed; stop." }
npm run typecheck
npm run build
git diff --check
```

## Acceptance

- Open a resolved/ignored exception where `resolved_by = '1'` and confirm the dialog shows the real backend `users.username`, not `1`.
- Open an unresolved exception and confirm `Resolved by: —`.
- Open a legacy exception with a missing actor and confirm `Unknown user` (only if such data is safely available).
- Verify existing employee metadata/filter and lifecycle actions remain intact.

Windows build and live acceptance: NOT RUN.
