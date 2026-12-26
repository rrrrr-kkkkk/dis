# M1 verification status

## Completed checks

- Backend: 19 pytest tests passed, covering authentication, email availability, password policy, JWT, settings persistence, environment updates, native folder chooser endpoint (mocked dialog), local connection and Alembic migration roundtrip.
- Backend lint: Ruff passed.
- Frontend: 19 Vitest tests passed, covering local-only API requests, validation, debounce, password strength, atomic Button, command aliases and keyboard command selection.
- Frontend lint: ESLint passed.
- Production build: TypeScript strict checking and Vite build passed.

## Pending checks

- The automated browser flow is defined in `client/tests/e2e/connection.spec.ts`. Playwright could not launch the installed browser; its browser process closed before the test started. Full browser execution and visual comparison remain pending.
- The native folder dialog must be checked in a running desktop session. The API test mocks the actual OS dialog and verifies that selection is staged rather than saved.
- The original asset files and local Inter font must be available for final pixel-level design verification. Preview colors are sourced from the design document; the application never fetches external images or fonts.

Run the verification commands in README and complete the live browser smoke test before marking M1 fully verified.
