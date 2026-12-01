# P7-02 — Keputusan UI Awal

## Arah visual
- **Gaya:** enterprise light, biru tenang, permukaan putih, border halus, angka KPI yang mudah dipindai.
- **Login:** panel brand biru dengan metrik ilustratif dan panel form putih; sign-in dinonaktifkan sampai auth API terhubung.
- **Dashboard:** sidebar collapsible, topbar, filter tanggal/lokasi (contoh), 4 KPI, grafik ilustratif, attention list, tabel contoh.
- **Responsif:** sidebar menjadi mobile drawer; KPI turun menjadi 2 kolom; tabel tetap bisa di-scroll.
- **Status data:** label DEMO DATA wajib terlihat. Semua sample harus diganti menggunakan hasil API setelah kontrak diverifikasi.

## Aksi yang masih nonaktif
- Form login (tidak mengirim credential atau request).
- Export, user menu, notifikasi aktual, menu halaman modul selain Dashboard.
- Permission, filter lokasional aktual, session lifecycle dan router autentikasi.

## Pekerjaan berikutnya
1. Verifikasi build dan tampilan melalui browser pada desktop dan mobile.
2. Pisahkan komponen UI reusable serta design tokens bila desain disetujui.
3. Pastikan autentikasi backend dan strategi session sebelum menghubungkan login.
4. Gunakan OpenAPI aktual backend untuk DTO dan error handling.
