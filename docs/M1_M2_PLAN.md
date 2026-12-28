# M1 and M2 completion plan

## M1

**Sources:** Backend and Agent Layer, pages 1–3; The User Interface, pages 1–4; UI design pages 7–13 and 19–21; architecture and assets guides.

**Risks:** invalid environment input, secrets in diagnostics, configuration precedence, loss of data when changing storage locations, local-only requests, and restart-dependent settings appearing to apply immediately.

**Approach:** retain the existing local token/JWT and modular layout. Make configuration validation explicit, separate live values from saved restart-only values, make the local storage layout predictable, and record privacy-safe run summaries. Keep the existing design tokens and asset loader. Treat process-level overrides as read-only. Test with isolated databases and no live model.

**Acceptance:** README setup, pinned dependencies, local startup, source precedence, validation errors, live settings, storage selection, structured logging and run metadata, wrong port/token/timeout and session recovery, keyboard navigation, and repeatable tests.

## M2

**Sources:** Backend and Agent Layer (complete 17-page edition), pages 3–4; The User Interface, page 4; UI design pages 22–26; Seed Data Complete Reference.

**Risks:** concurrent updates, lost drafts, duplicate retries, large result sets, unsafe seed import, and incompatible schema changes.

**Approach:** retain the existing record API and manual Save behavior, verify optimistic version checks and idempotency, tune server-side search and paging, improve keyboard access, and provide explicit fictional Swagger fixtures, separate from the original seed dataset.

**Acceptance:** lasting storage for events, conversations/messages, workflows and memory as well as tasks/notes; explicit relationships; migrations and transactional history; full-text search across tasks, notes and messages; retention; conflict resolution; retry without duplicates; bounded rendering; and tests with isolated large datasets.

## Scope

M1 and M2 only. M3–M10 are read for dependencies, not implemented. No external assets, services or live LLM calls. Preserve existing database data and migration history.
