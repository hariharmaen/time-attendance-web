# P7-03 — Design System & Responsive Baseline

## Scope implemented
- Incremental patch over the exact P7-02 source; original Login/Dashboard visuals remain.
- Shared UI components: `Button`, `SearchField`, `EmptyState`, `StatusBadge` in `src/components/ui.tsx`.
- CSS design tokens and keyboard focus, reduced motion, mobile sidebar expanded mode.
- Mobile menu: `aria-controls` / `aria-expanded`, Escape closes; existing overlay and close button retained.
- `src/config/api.ts` contains **public build-time configuration only**, and makes **no HTTP calls**.
- Authentication and real permissions are **not implemented**. Dashboard stays labeled DEMO DATA.

## Known limitations / QA gate
- Screen state is preview-only, not production routing.
- Dashboard KPI values are illustrative and not recalculated when location filter changes.
- Real backend route/DTO/security contract must be read directly from current `api/openapi.yaml` for P7-04/P7-05.
- Browser QA required on desktop and 375px/768px mobile/tablet, including menu Escape, tab navigation, search empty state, horizontal table scroll.
- No claim of backend integration or production authentication.
