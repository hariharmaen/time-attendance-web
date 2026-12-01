# P7-05E — Location Selector (Frontend)

## Scope

- Ganti input angka Location ID di Live Dashboard dengan dropdown yang memuat nama lokasi dari `GET /api/v1/locations`.
- Bearer JWT existing; token tetap hanya berada di memori. Filter reporting tetap mengirim `location_id` yang dipilih.
- Nilai kosong berarti **All locations** (tanpa parameter `location_id`).
- Ambil seluruh halaman lokasi (`page`, `limit=100`), tidak hanya halaman pertama. Nama + kode membantu menghindari ambiguitas.
- Jika lookup lokasi gagal/403, pilihan dinonaktifkan, pesan error dan tombol Retry ditampilkan, sementara reporting semua lokasi tetap bisa berjalan sesuai hak permission reporting.
- HTTP 401 pada lookup tetap memicu `onUnauthorized()` existing.
- Mengubah pilihan lokasi mengembalikan pagination attendance ke halaman 1 dan membersihkan pencarian halaman.
- Tidak mengubah backend, skema database, auth, atau mode dashboard preview.

## Penerapan

Ekstrak ZIP ke root `D:\Projects\me\time-attendance-web` dengan struktur folder tetap. Patch berisi `src/features/reporting/LiveDashboard.tsx`, `src/features/locations/locations.ts`, `src/styles.css`, dan dokumentasi ini.

**P7-05B hotfix:** revisi sebelumnya yang menghapus `sort` Daily Attendance dari `exceptionSummary` sudah disertakan.

## Acceptance di Chrome

1. Login `dev_ui_admin`, buka Dashboard. Filter Location otomatis berisi `All locations`, `P7C Demo Jakarta (P7C-LOC-A)`, `P7C Demo Bandung (P7C-LOC-B)`; ID tidak perlu dihafal.
2. Tanggal 2026-11-30: All locations = attendance 8, present 5, late minutes 30, open exceptions 2.
3. Jakarta = 6 / 5 / 30 / 1; Bandung = 2 / 0 / 0 / 1.
4. Network menunjukkan `GET /api/v1/locations?page=1&limit=100` (HTTP 200), reporting tetap 200, dan filter `location_id` mengikuti lokasi dipilih.
5. Token expired => kembali ke Login. Kegagalan lookup => pesan, Retry. Uji 403 hanya dengan akun berpermission terbatas (NOT RUN sampai dilakukan).

Status build lokal developer dan pengujian live harus diverifikasi pada workstation.
