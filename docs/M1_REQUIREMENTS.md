# M1 — App foundation and connection

Source: `Local Desktop Assistant Backend and Agent Layer.pdf`, pages 1-3; `Local Desktop Assistant_ The User Interface.pdf`, pages 1-4; `Lumi UI Design Document (Complete Pages 1-62) (1).html`, design system and Connect, App Shell, Runtime Settings; architecture and assets guides.

| Requirement | Implementation | Verification target |
| --- | --- | --- |
| Start from README, strict React/TS/Vite, lint, tests | Root README, scripts, client package/tsconfig/eslint | setup/build/lint |
| Connect address + local API token | ConnectPage, connectionSchema, `/api/auth/session` and `/api/connection` | wrong port/token, trailing spaces |
| Session-only token; no URL/logs | globalSlice, localBaseQuery, log middleware | API tests, browser guard |
| One API layer, timeout/cancel/error mapping | RTK Query `apiSlice.ts` | central API unit test |
| Shell navigation and design tokens | AppShell, preview tokens + original asset import | manual visual verification with original assets |
| Backend unreachable, token rejected, LLM key missing | ConnectPage, AppShell status/banner polling | unit and browser cases |
| Runtime settings, restore defaults and restart tags | settings controller/service and SettingsPage | settings integration test |
| No requests outside own backend/local client | local address allowlist, no remote assets, browser request guard | API unit and E2E tests |
| Local token-based session (user addition) | ConnectPage, auth controller/service/repository, local session model | token validation, session API, browser flow |
| JWT, startup verification and disconnect | JWT utils, local session DB, require_session, SessionGate | protected route, reload verification and revocation tests |
| Alembic migrations | migrations/env and versioned revisions | upgrade/downgrade test |
| Log rotation and structured errors | logging_config, request middleware, exception handlers | log inspection, request ID/API tests |
| Optional theme | Light/Dark/System selection | visual check |
| Configuration precedence and local data | Config validation, SettingsService and staged relocation | Invalid input, portability and pending restart tests |
| Observability | Local Observer and request middleware | Technical run metadata and privacy test |
| Dependency pinning | requirements-lock.txt and package-lock.json | Setup and dependency checks |

## Decisions and boundaries

- The user approved FastAPI, SQLite, SQLAlchemy, Alembic and React TypeScript. React 19, RTK Query, RHF, Zod and SCSS modules follow the supplied brief.
- Connect exchanges the local API token for a revocable JWT. The address, local API token and JWT are stored only in browser sessionStorage; the application verifies the restored JWT with the backend before opening protected routes after reload. Rejected JWTs are cleared, offline sessions remain unverified with retry, and Forget this token clears both credentials. No account registration or refresh-token flow is required. Legacy account tables remain intact for existing databases.
- The asset loader uses `client/src/assets/` as its source. The preview stylesheet contains exact colour declarations from the supplied design HTML. Exact visual comparison and font rendering require the original design pack and local Inter font.
- The M1 setup is loopback only. Allowlisted non-secret settings can be saved in their settings file or environment file. Process-level and command-line overrides remain read-only. API port, data folder and maximum jobs show restart status. Model management, task/note data, scheduler, chat, metered model usage and all M2–M10 functionality are not represented as fake data.
- No actual user account, database, API key or secrets are included in source control. Session creation and migrations create local data.
- The LLM configuration uses provider-neutral environment variables and a model identifier; M1 does not invoke an LLM. Provider protocol adapters and model availability are later milestone work.
- Do not mark M1 verified until the test and build commands in README pass and assets have been checked. See `VERIFICATION.md`.
