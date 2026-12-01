# P7-06E — Employees UI Refinement & Filter Acceptance

## Scope
Frontend WEB only. Align native Employees filter dropdowns with Time Attendance design (38 px height, radius, border, padding, responsive wrapping). No changes to Employees CRUD, status values, API calls, RBAC, session, database or server.

## Install
From `D:\Projects\me\time-attendance-web`, extract ZIP to `.`. This patch replaces `src/styles.css` with the P7-06D baseline plus an appended scoped CSS section. If `styles.css` has local edits beyond P7-06D, back it up and merge only the CSS section first.

## Acceptance (browser)
- Typecheck and build with npm scripts.
- Employees: Organization Level, Position, Status dropdowns have consistent height and spacing at desktop width.
- Narrow screen: controls wrap without horizontal overflow.
- Filter each dropdown individually and in combination; visible employees match selection.
- Changing a filter returns pagination to page 1; reset to All displays original list.
- No-match shows empty state, with no stale rows.
- Add/Edit/Delete and Cancel/Save remain unchanged and previously PASS; no repeat needed unless a regression is observed.

## Status
Static patch packaging only; browser testing and local npm validation NOT RUN.
