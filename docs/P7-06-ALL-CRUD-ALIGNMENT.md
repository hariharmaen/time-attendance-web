# P7-06 — All CRUD action alignment

Scope: frontend only. A small idempotent PowerShell patch that appends/replaces a named CSS block in the existing `src/styles.css` without overwriting the file with an older version. It targets the shared `.locations-management` wrapper used by Device Locations, Organization Levels, Positions, and Employees.

From WEB root, execute `powershell -ExecutionPolicy Bypass -File .\scripts\apply-crud-action-alignment.ps1`, then `npm run typecheck` and `npm run build`.

Acceptance: Refresh and Add buttons share the same baseline and height (40px) on all four pages; Cancel and Save in Add/Edit dialogs are aligned; behavior remains correct on mobile. No route, API, auth, permission, or database changes. The Employees-only CSS already installed may remain; the shared rules take precedence when loaded later in styles.css. If a later component stylesheet overrides the shared rules, inspect CSS precedence and adjust the shared selector rather than replacing source files wholesale.
