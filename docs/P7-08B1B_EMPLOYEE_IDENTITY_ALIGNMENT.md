# P7-08B.1B — Employee Identity Alignment (WEB)

Requires backend P7-08B.1A deployed on port 8080.

Changes only:
- src/features/exceptions/exceptions.ts
- src/features/exceptions/ExceptionsPage.tsx

Displays emp_code — employee_name in list and detail.
Employee Code text filter sends exact employee_code to server before pagination.
Does not change lifecycle, permissions, or DB schema.

Install from repository WEB root:

```powershell
Expand-Archive -Path "$env:USERPROFILE\Downloads\TimeAttendance_WEB_P7_08B1B_Employee_Identity_Alignment.zip" -DestinationPath "." -Force
git apply --check .\patches\P7-08B1B-exception-employee-identity.patch
if ($LASTEXITCODE -ne 0) { throw "Patch mismatch. Do not force apply." }
git apply .\patches\P7-08B1B-exception-employee-identity.patch
if ($LASTEXITCODE -ne 0) { throw "Patch application failed." }
npm run typecheck
npm run build
git diff --check
```

Test:
1. Filter employee_code P7C-E007; check server returns employee only.
2. List row and Details display P7C-E007 — P7C Demo Employee 07 rather than #7.
3. Empty filter returns server paginated list; null employee shows Unassigned.
4. Acknowledge/Resolve/Ignore remain unchanged; no retests of already PASS lifecycle needed.

Status: patch generated from prior P7-08B baseline; Windows build and live acceptance NOT RUN.
