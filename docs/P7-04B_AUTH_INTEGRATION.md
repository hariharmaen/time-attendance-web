# P7-04B — Authentication Integration

## Kontrak backend yang digunakan

- `POST /api/v1/auth/login`: JSON `username`, `password`.
- Success `200`: `data.access_token`, `data.token_type = Bearer`, `data.expires_at` (RFC3339).
- Failure: `400` validasi; `401` kredensial/akun tidak aktif; `429` rate limit (`Retry-After`); `500` internal.
- Protected endpoints memakai HTTP `Authorization: Bearer <access_token>`; trusted permission dan scope berasal dari pemeriksaan backend, bukan claim/UI.
- OpenAPI saat ini **tidak** menyediakan refresh-token, logout/revoke endpoint, atau `GET /me`.

## Keputusan keamanan frontend

- Access token hanya disimpan di React memory state, **tidak** di localStorage/sessionStorage/cookie/URL/log.
- Reload browser = kembali ke Login. Sign out lokal membuang token dari memory, **tidak** melakukan revoke di backend.
- Expiry berdasar `expires_at` dari backend; session berakhir otomatis. Backend tetap otoritas final: token bisa revoked/nonaktif sebelum expiry.
- HTTP client P7-04A tidak otomatis mengirim token. Gunakan `authorizationHeader(session)` hanya untuk endpoint protected; `401` harus menghapus session ketika modul terhubung pada P7-05.
- UI tidak mengambil identitas pengguna/role/permission dari JWT; tidak tersedia API `/me`. Sidebar demo belum permission-filtered.
- Dashboard masih **DEMO DATA**, termasuk bila pengguna sudah login. Preview dashboard tetap dibuka tanpa login tetapi semua data hanya ilustrasi; tidak ada akses data privat di preview.
- Gunakan HTTPS production. Dalam development gunakan Vite proxy untuk mencegah masalah CORS; backend lokal di port berbeda diproxy oleh `VITE_DEV_API_PROXY_TARGET`.

## Uji lokal

1. Salin `.env.example` menjadi `.env.local`; set origin backend yang benar di `VITE_DEV_API_PROXY_TARGET`.
2. Start backend dan `npm run dev` (restart Vite setelah mengubah env).
3. Test salah password → 401 tanpa token; credential benar → dashboard bertanda demo; keluar → login.
4. Test rate limit → pesan 429, tidak mengulang request otomatis.
5. Reload dashboard → kembali Login jika token hanya di memori.
6. Test expiry pada waktu yang benar, dan DevTools Network: request harus hanya menuju `/api/v1/auth/login` pada same-origin.
7. `npm run typecheck` dan `npm run build`.

## Batasan

P7-04B bukan halaman aplikasi production lengkap. Tidak ada `/me`, refresh, server-side logout, atau dashboard reporting live. P7-05 memerlukan implementasi authenticated data requests + 401 invalidation dan metadata permission yang diturunkan dari backend.
