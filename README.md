# Time Attendance Web — P7-02 UI Starter

Starter **React + TypeScript + Vite** untuk desain awal Login dan Dashboard. Semua angka dan nama yang muncul adalah **data ilustrasi statis**, bukan hasil API, dan tidak mewakili karyawan nyata.

## Jalankan di Windows PowerShell

```powershell
cd D:\Projects\me\time-attendance-web
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite (default `http://127.0.0.1:5173`).

## Validasi

```powershell
npm run typecheck
npm run build
```

## Batasan keamanan dan API

- Tombol **Sign in** sengaja nonaktif. Tidak ada mock login, token palsu, penyimpanan token, atau bypass auth.
- Tombol **View dashboard design** membuka **preview UI statis**, bukan authenticated route.
- Navigasi modul selain Dashboard menampilkan placeholder, bukan fitur palsu.
- Export nonaktif; belum ada kontrak export yang dikonfirmasi.
- Integrasi API belum dilakukan. Sebelum mengaktifkan login, cocokkan `api/openapi.yaml` backend yang aktual dan tentukan strategi session/token bersama backend.
- UI permission bukan pengganti otorisasi backend.

## Tahap berikutnya

P7-03: component tokens & responsive QA, lalu P7-04 authentication integration setelah kontrak auth diperiksa. Jangan klaim production-ready.


P7-04A adds a typed API transport (`src/lib/api/client.ts`) but does not enable login. See `docs/P7-04A_API_FOUNDATION.md`.


### P7-04B Auth

Lihat `docs/P7-04B_AUTH_INTEGRATION.md`. Salin `.env.example` ke `.env.local`, sesuaikan `VITE_DEV_API_PROXY_TARGET` dengan origin backend dev, jalankan `npm run dev`. Dashboard masih demo; token hanya in-memory.
