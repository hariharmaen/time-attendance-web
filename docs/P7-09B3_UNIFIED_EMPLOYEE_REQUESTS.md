# P7-09B.3 — Unified Employee Requests

The Employee Reasons page presents **one table** for single-day and period requests. It uses `GET /api/v1/employee-requests` for server-side filtering, sorting, and pagination across both source tables. This avoids incorrect pagination caused by merging two separately paginated API responses in the browser.

Filters: type, employee code (exact match), status, reason, and date-overlap. Employee identity is displayed as code + name; `request_type` identifies the correct existing detail API. Creating a request uses existing endpoints and is unchanged. Calendar day count is informational, not a leave balance or working-day calculation.

Backend deployment is required before enabling this screen. No migration is required; version 000009 must already be applied. Run local `npm run typecheck` and `npm run build` and live acceptance after applying patch; do not change `ta_dev` directly.
