# Frontend Agent Instructions — Time Attendance

## Rules
- Read `HANDOFF.md` first, then active section of `ROADMAP.md`, then relevant files only.
- Use Indonesian for documentation, task reports, and handoff. Technical identifiers remain in English.
- Implement incrementally. Avoid unrelated refactors or speculative dependencies.
- Backend OpenAPI is the API contract source of truth; never invent available endpoints or response fields.
- Use TypeScript strict mode and explicit, typed API boundaries; handle loading, empty, error and forbidden states.
- Backend is authoritative for authentication, authorization and location scope. Client UI permission guards are supplementary, not security enforcement.
- Never persist access tokens or sensitive employee fields in logs. Prefer secure cookie-based auth only if backend contract supports it; otherwise document an agreed token strategy before implementation.
- Do not expose restricted PII or salary. Do not cache sensitive responses indefinitely.
- Keep `ROADMAP.md` stable and update `HANDOFF.md` after each milestone with evidence, files, blockers, next step.
- Token efficiency: targeted reads/tests, minimal diffs, concise reports; do not repeat validated milestones unless affected.
- No automatic commit or push unless explicitly authorized.
