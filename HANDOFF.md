# HANDOFF — Time Attendance Frontend

## Status, 30 November 2026
- P7-01 blueprint: PREPARED.
- P7-02 visual starter: user confirmed Login + Dashboard visible in Windows browser.
- P7-03: user reported 2 `import.meta.env` TS errors; solution was a `vite-env.d.ts` file. User has not supplied post-fix build results.
- P7-04A: API transport added, but authentication NOT connected; source still requires local build and OpenAPI review.
- Backend CI: P6-03 GitHub Actions run 46339426494 SUCCESS, MariaDB + PostgreSQL.
- Frontend Git commit/push: not performed.

## What changed P7-04A
- Added `src/vite-env.d.ts` to fix Vite environment type declarations.
- Added `src/lib/api/client.ts`: sanitized error handling, timeout, cancellation, JSON transport, no credentials.
- Added `docs/P7-04A_API_FOUNDATION.md`.
- No UI, package, migration or backend changes.

## Do not guess
- Login remains disabled and Dashboard is clearly marked DEMO DATA.
- No fake auth, no token storage, no guessed endpoint or DTO.
- Before P7-04B, read backend `api/openapi.yaml` plus actual CORS/auth setup.

## Next
1. Run `npm run typecheck` and `npm run build` locally, report actual result.
2. Provide current backend `api/openapi.yaml` or relevant login request/response schemas and auth endpoint description for P7-04B.
3. Implement authenticated login and protected routing using verified contract only.


## P7-04B — Auth Integration (2026-11-30)
- Login API mengikuti openapi.yaml upload: POST /api/v1/auth/login, data.access_token/token_type/expires_at.
- Session volatile in-memory, logout lokal, expiry timer, dashboard masih demo, preview eksplisit.
- Vite same-origin proxy untuk development; tidak ada secret VITE env.
- Validasi Node/typecheck/build dicatat berdasarkan hasil aktual.
- Next: P7-05 reporting authenticated + 401 invalidation; kebutuhan backend /me atau permission-introspection belum tersedia.
