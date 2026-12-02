# P7-09A.1 — Reason Categories & dropdown

- Source: API contract `GET/POST /api/v1/reason-categories`, `PUT/DELETE /api/v1/reason-categories/{code}` and existing P7-09A UI.
- Reasons page: **Manage categories** opens an inline category directory with create, edit, delete and refresh. Form category selection and filter use dropdowns; category codes remain internal values.
- Category fields: `code` (1–20 chars), `name` (1–60 chars), `sort_order` (nonnegative integer), `is_active` (boolean). Backend handles final validation, permissions and errors.
- Required permissions: `reason_categories.read/create/update/delete` as appropriate; do not disable server RBAC. Existing `reason_categories.read` alone cannot mutate categories.
- Deleting a category unassigns that category from associated reasons according to the current backend contract. Confirm before deletion.
- No backend changes, migrations, Docker or seed operations.
- Acceptance: create category through UI, see it in Reason dropdown, assign to Reason, edit category, validate filters, and delete with explicit warning. Live tests NOT RUN.
