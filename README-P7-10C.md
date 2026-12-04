# P7-10C — Schedule Calendar Editor (Frontend)

Patch khusus repository `D:\Projects\me\time-attendance-web`, berdasarkan source yang dikumpulkan 4 Desember 2026.

## Perubahan

- Calendar bulanan sebagai editor default di Schedules > Dates / Worktimes.
- Klik cell untuk menyiapkan Worktime atau OFF; multi-select, Copy previous, Repeat onward dalam bulan aktif.
- Review perubahan; confirm khusus penggantian/penghapusan. Periksa ulang tanggal yang disentuh di server sebelum mengirim request.
- Save menggunakan API create/update/delete Schedule Detail existing. Tidak atomik: jika gagal, berhenti; tidak retry otomatis; reconciles berdasarkan server.
- List View, Bulk Assign, Weekly Rotation tetap tersedia.
- Maksimal 31 perubahan pending sekali Save (satu bulan), tetapi pindah bulan tidak menghilangkan draft selama belum disimpan.
- Copy/Repeat hanya menyalin hari yang telah memiliki Worktime; hari kosong tidak digunakan untuk menghapus target. Untuk menghapus pilih Clear assignment dan konfirmasi.
- Holidays API digunakan hanya untuk marker non-blocking, bukan menentukan OFF.

## Instalasi PowerShell 5.1

```powershell
cd D:\Projects\me\time-attendance-web
Expand-Archive -Path "$env:USERPROFILE\Downloads\TimeAttendance_ScheduleCalendar_Editor_P7-10C_v1.zip" -DestinationPath "." -Force
.\Apply-ScheduleCalendar-v1.ps1 -DryRun
.\Apply-ScheduleCalendar-v1.ps1
npm run build
```

`DestinationPath "."` adalah root repository aktif. Ekstrak hanya menaruh `patch/` dan installer; source produksi berubah hanya ketika Apply berjalan. DryRun tidak mengubah file.

Installer menolak source yang berbeda dari baseline terbaru, memverifikasi SHA256 payload, membuat backup di `%TEMP%`, dan melakukan rollback copy jika gagal saat instalasi. Tidak menyentuh backend, migrasi, atau ta_dev.

## Acceptance manual

1. Pilih Schedules > Dates / Worktimes: kalender muncul langsung pada bulan sekarang; navigasi bulan tidak membutuhkan Start/End Date.
2. Pilih Worktime OFF lalu klik dua tanggal (uji pada jadwal yang bisa diedit). Klik Review changes; konfirmasi Save.
3. Edit tanggal existing: tampil sebagai replacement dan memerlukan checkbox konfirmasi.
4. Aktifkan Select multiple dates; pilih beberapa cell, Apply to selected, lalu Review.
5. Jalankan Copy previous dan Repeat onward; pastikan hari kosong sumber tidak menghapus jadwal target.
6. Buat draft lalu coba pindah bulan: draft bertahan; Close/Switch schedule meminta konfirmasi.
7. Verifikasi List View, Bulk Assign, Weekly Rotation masih tersedia.
8. Simulasikan konflik dua tab sebelum Save: perubahan lama harus ditolak sebelum write.
9. Verifikasi `npm run build` PASS dan tidak ada error Console; gunakan `git diff --check` bila repo Git tersedia.

## Batasan

Bukan batch atomik; setiap perubahan menggunakan request individual yang telah tersedia. Konflik dapat tetap terjadi di sela pemeriksaan dan penulisan; backend 409 menghentikan rangkaian. Jumlah request dibatasi 31 per save. Scope pengujian di lingkungan ChatGPT: sintaks TSX + logic unit isolated PASS; FULL npm build dan E2E browser pada repo Windows belum dijalankan.
