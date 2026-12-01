# P7-07B — Schedules dan Worktime per Tanggal

## Scope
- WEB only: halaman Schedules dan schedule date details melalui kontrak OpenAPI existing.
- List/Create/Update/Delete `/api/v1/schedules`, list/create/update/delete `/api/v1/schedules/{id}/details`.
- Filter organisasi memakai `levels`; Worktime dipilih berdasarkan namanya (bukan ID manual).
- Penugasan schedule ke karyawan (`employee-schedules`) belum diaktifkan pada patch ini.
- Tidak ada perubahan login, session persistence, API backend, DB, migration, Docker, atau seeding.

## Instalasi WEB
```powershell
cd D:\Projects\me\time-attendance-web
Expand-Archive `
    -Path "$env:USERPROFILE\Downloads\TimeAttendance_Frontend_P7_07B_Schedules_CRUD_Patch.zip" `
    -DestinationPath "." `
    -Force
powershell -ExecutionPolicy Bypass -File .\scripts\apply-p707b-schedules.ps1
npm run typecheck
npm run build
```

`DestinationPath "."` adalah WEB karena directory aktif sudah diubah ke time-attendance-web.

## Permission development
- `schedules.read`, `schedules.create`, `schedules.update`, `schedules.delete`
- `schedule_details.read`, `schedule_details.create`, `schedule_details.update`, `schedule_details.delete`: pastikan kode permission tepat di source backend sebelum membuat grant.
- `levels.read` dan `worktimes.read` dibutuhkan untuk dropdown.
- HTTP 403 harus diperlakukan sebagai penolakan backend, bukan di-bypass.

## Acceptance
1. Jalankan API dan WEB seperti sebelumnya; login dengan akun development.
2. Buka Schedules; list tampil / empty state bila belum ada schedule.
3. Add schedule code `DEVSCH1`, name `Development Regular`, pilih Level opsional, simpan.
4. Pilih `Dates / Worktimes`, Add date dan pilih Worktime yang sudah dibuat; edit, hapus detail.
5. Edit nama/status schedule, kemudian delete schedule pengujian yang tidak direferensikan.
6. Uji duplicate code / duplicate tanggal harus memunculkan error 409; 403 jika permission belum cukup.
7. Periksa Cancel/Save sejajar, F5 tidak mengakhiri sesi yang masih berlaku.

## Status
- Source patch disiapkan; typecheck/build dan live acceptance pada Windows belum dijalankan.
