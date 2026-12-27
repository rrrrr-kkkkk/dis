# Milestones 1–2 verification

## Scope

M1 and M2 core features are implemented and covered by automated tests. At the user's request, notes use explicit Save instead of the design's autosave behaviour. Full visual acceptance is pending the original assets and browser smoke tests. M3-M10 are not implemented. Optional M2 delete undo and common-action shortcuts are not claimed complete.

## Completed checks

- Backend: 32 pytest tests passed. Coverage includes token/JWT authentication, local connection, settings validation and single-field default updates, locked runtime overrides, secret preservation, native folder selection (mocked), Alembic roundtrip and schema comparison, record validation, server-side search/paging, concurrent writes and retries, version conflicts, note history, trash expiry, tab counts, invalid payloads, query bounds, settings boundaries, tag search/restore, legacy request compatibility and demo seeding.
- Backend lint: Ruff passed.
- Frontend: 57 Vitest tests passed. Coverage includes local-only API and query encoding, connection/session recovery, command palette, row default reset and locked fields, draft recovery, stable-key retries, explicit Save and long-pause validation, input validation, conflict handling, line diff, windowing, date/time controls, numbered pagination, server tab counts, confirmation dialogs, IST date formatting, history current version, conflict persistence, merge suggestions, form validation boundaries and stable retry keys after malformed success responses, inline note editing, newer edits during a manual save, manual Save focus stability, redundant-save protection and stale-backend validation messages.
- Frontend lint: ESLint passed.
- Production build: TypeScript strict checking and Vite build passed for the document editor implementation. Vite reports a non-blocking chunk size warning.
- The existing M1 Playwright connection suite passed in installed Chrome, including wrong token/port, reloading a JWT session, local-only browser requests, theme, folder chooser staging, command search and mobile navigation. Browser screenshots were generated.

- Current configured database: Alembic current and heads both report 0004_note_tag (head).
- Source control: the local environment file, virtual environment, node_modules and generated database are ignored. No local environment or data files are tracked.

## Remaining checks

- The M1 row reset browser scenario and new M2 Playwright file are present; the final browser run could not be verified because the environment's security review blocked the process. Run the browser suite in an approved local environment to verify these scenarios at laptop/mobile sizes.
- The original icon/illustration pack and Inter font are not present in the current asset directory. The local-only fallback uses text and supplied design tokens. Exact asset-based visual fidelity cannot be confirmed until the supplied files are available.
- Actual native OS folder dialog remains a manual desktop smoke test; automated tests use a mock.
- Python reports existing dependency deprecation warnings for Starlette TestClient and Alembic configuration; both suites pass.

Use the README commands to rerun checks. The M2 browser suite uses mocked local API responses while integration tests exercise the actual FastAPI/SQLite data layer. No browser suite or unit test requires an LLM.
