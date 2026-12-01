# P7-04D — Session Persistence (Frontend / WEB)

Install from the frontend repository root using `git apply --check` then `git apply`. This does not replace the entire App.tsx. Keep existing unrelated changes.

## Behavior
- JWT saved in **sessionStorage** for the current tab only; no localStorage, cookies, or URL tokens.
- F5 reload: read session, check local expiry, then make a protected read to `/api/v1/locations`. HTTP 200 or 403 indicates authenticated JWT; HTTP 401 clears the session and displays the session-expired notice.
- Temporary API/network failure shows Retry connection or Sign in again; it does not silently destroy the saved token.
- Sign Out clears storage; idle JWT expiry clears storage and displays existing notice.
- The backend is unchanged: JWT TTL remains 15m; no refresh token.

## Limitations
- sessionStorage is readable by JavaScript: XSS can steal tokens. Use only as a temporary development approach pending a secure production auth architecture.
- Some browsers may restore per-tab storage on tab restoration; this is not a global persistent login mechanism.
- In the absence of `/api/v1/auth/me`, the restoration probe uses Locations read. HTTP 403 is accepted only as proof that authentication middleware accepted the token; it does not grant access to locations.

## Acceptance
1. Login; press F5 within 15m: Dashboard loads after verification.
2. Click Sign Out; press F5: remains on Login.
3. Login and stay idle past expiry: Login shows "Your session has expired. Please sign in again."
4. F5 after expiry: remains on Login with expired notice.
5. With backend temporarily unavailable, F5: restore screen shows Retry connection (no silent logout).
6. Invalid/revoked JWT on restoration: HTTP 401 -> Login with expired notice.

No backend changes, migrations, Docker, or re-seeding. No production security approval implied.
