# P7-08A — Attendance Records (read-only)

Scope: Existing `Attendance` sidebar link now opens an API-backed read-only attendance list. Reuses `reportingApi.dailyAttendance`, `AuthSession`, and HTTP-401 handling. Date range and status filters, Refresh and server pagination. No mutation endpoints or new permissions introduced.

Prerequisite: Reporting client from P7-05A and backend reporting read permission already in use by Dashboard.

Backend source: `GET /api/v1/reports/daily-attendance`, query `date_from`, `date_to`, `status`, `sort`, `page`, `limit`. Fields `data`, `meta`, `summary` per existing OpenAPI. Data subject to backend location authorization.

No writes; no corrections, raw punch ingestion, processor execution, exception workflow, migration, seeding or database changes. Do not confuse this view with the mutation API for manual attendance corrections.

Acceptance (Windows): npm run typecheck; npm run build; open Attendance; change date/status filters; verify pagination and API data; check empty/403/401 states. Mark live acceptance NOT RUN until verified.

Note: `src/App.tsx` is not included in ZIP; scoped PowerShell script applies a two-anchor change to the user's newer source. It refuses mismatched baselines. Use `git diff --check` and review diff before committing.

UI status: read-only until P7-08B. Display values are API data, not mock data.
