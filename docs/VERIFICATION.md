# M1 verification status

## Completed checks

- Backend: 19 pytest tests passed, covering local-token validation, JWT creation and revocation, expiry and legacy-token rejection, session rate limiting, settings persistence, environment updates, native folder chooser endpoint (mocked dialog), local connection and Alembic migration roundtrip with legacy data preservation and schema comparison.
- Backend lint: Ruff passed.
- Frontend: 26 Vitest tests passed, covering local-only API requests, token validation, direct Connect-to-Settings flow, session-only JWT storage, startup verification without issuing a new JWT, expired-session handling, offline retry, forgetting credentials, disconnect, atomic Button, command aliases and keyboard command selection.
- Frontend lint: ESLint passed.
- Production build: TypeScript strict checking and Vite build passed.

## Pending checks

- The automated JWT browser flow is defined in `client/tests/e2e/connection.spec.ts`. Playwright could not launch the installed Edge browser; its browser process closed before the test started. Full browser execution and visual comparison remain pending.
- The native folder dialog must be checked in a running desktop session. The API test mocks the actual OS dialog and verifies that selection is staged rather than saved.
- The original asset files and local Inter font must be available for final pixel-level design verification. Preview colors are sourced from the design document; the application never fetches external images or fonts.

Run the verification commands in README and complete the live browser smoke test before marking M1 fully verified.
