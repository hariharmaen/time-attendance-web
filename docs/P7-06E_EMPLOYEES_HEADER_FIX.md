# P7-06E — Employees header UI fix

Scope: frontend only. Based on P7-06D EmployeesPage and P7-06E filter styles.

- Removes the developer-facing note mentioning HandKey and hidden fields.
- Updates page subtitle to a device-neutral employee description.
- Aligns Refresh and Add employee controls at equal height (40px), scoped only to Employees.
- Does not change CRUD, filters, permissions, API contracts, or data model.

## Acceptance
1. Run `npm run typecheck` and `npm run build`.
2. On Employees, verify Refresh / Add employee are aligned on desktop and mobile.
3. Confirm the technical HandKey note is gone.
4. Confirm Add/Edit/Delete and filters remain unchanged.

Device access authorization is a separate backend/data-model task; this patch does not claim to enforce device assignment.
