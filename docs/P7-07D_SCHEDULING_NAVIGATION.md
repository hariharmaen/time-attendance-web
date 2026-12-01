# P7-07D — Scheduling sidebar navigation

## Scope

Convert existing `Scheduling` placeholder menu to a collapsible navigation group containing:
- Worktimes
- Schedules
- Employee Schedules

Preserve all existing page renderer conditions, permissions, and module logic. Only `src/App.tsx` (sidebar) and `src/styles.css` (scoped styles) are changed. The script fails closed when menu markup differs and supports idempotent re-runs.

## Run from frontend root

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\apply-p707-nav-scheduling.ps1
npm run typecheck
npm run build
git diff --check
git diff -- src/App.tsx src/styles.css
```

## Acceptance

1. Sidebar has one `Scheduling` parent; it expands/collapses by click.
2. Its children are Worktimes, Schedules, Employee Schedules, not repeated at top level.
3. Each child loads the same existing CRUD page and preserves permission checks.
4. Active child highlights and its parent is indicated as active.
5. Dashboard and other sidebar entries are unaffected, including mobile sidebar close after selecting a child.

No API, DB, migration, or data updates.
