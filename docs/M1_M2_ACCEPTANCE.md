# M1-M2 acceptance

Scope: Backend and Agent Layer (17-page edition), pages 2–4; The User Interface, pages 3–4; UI design pages 7–13 and 19–26; architecture and asset guides; Seed Data Reference Document. Later milestones are excluded.

## Backend

| Milestone | Requirement | Implementation |
| --- | --- | --- |
| M1 | Reproducible project and secret policy | README, pinned dependency lock, setup script, ignored local data |
| M1 | Configuration sources and validation | AppConfig, config_validation, SettingsService; CLI, environment, saved settings and defaults |
| M1 | Change safe settings live | Runtime settings watcher; process overrides and restart metadata |
| M1 | Choose local data location | Native folder picker/manual input, staged SQLite backup and relocation |
| M1 | Private logs and observability | Rotating technical logs, run ID, request ID, UTC timestamp, duration, status, nullable cost; local run files |
| M1 | Initial test suite | Isolated test clients, loopback-only network fixture |
| M2 | Storage for all required entities | Records and typed DataEntity storage for events, conversations/messages, workflows and memory |
| M2 | Evolving schema | Alembic 0001–0005; migration backfills current record snapshots and FTS indexes |
| M2 | Data-access interface | RecordRepository/RecordService and DataRepository |
| M2 | Linked data rules | Conversation-to-message and entity-to-history cascade; reject invalid message parent |
| M2 | Full-text search | FTS5 trigram, parameterized literal search and short-query fallback |
| M2 | History and restore | Snapshots; restoring creates a new revision; previous task history not captured before 0005 is unavailable |
| M2 | Concurrent writes | SQLite BEGIN IMMEDIATE, expected version and stable request keys; conflicts reject stale changes |
| M2 | Retention | 30-day trash, expired records excluded; record cleanup on writes and explicit preview/purge maintenance command |
| M2 | Isolated tests | Temporary SQLite databases; demo fixtures, repeat import, migration and search scenarios |

## Frontend

| Milestone | Requirement | Implementation |
| --- | --- | --- |
| M1 | React/TS/Vite setup and design system | Existing atomic components, SCSS modules, asset loader and design tokens |
| M1 | Safe connection and token | Connect page, sessionStorage JWT, verification after reload, distinct errors |
| M1 | One API layer | RTK Query, local URL validation, cancellation, timeout and normalized errors |
| M1 | App shell and settings | Local-only shell, connection banner, retry/address change, source labels, active/pending values, reset and Discard |
| M1 | Keyboard and responsive layout | Skip link, focus states, command palette, mobile settings layout and keyboard-scrollable lists |
| M1 | No external requests | Local API tests and browser route interception; local asset paths |
| M2 | Task and note list | Server-side search/sort/filter/page, windowed rendering and stable row identity |
| M2 | Create and edit checks | Zod and backend Pydantic validation |
| M2 | Notes history | View, compare, restore, manual Save |
| M2 | Archived/deleted items | Archive/Trash tabs, confirmation and restore |
| M2 | Changed elsewhere | Keep mine, Take theirs, Combine |
| M2 | Retry safety | Stable request identifiers and session draft recovery |

## Scenarios

- Priya: invalid configuration is rejected, wrong port and token whitespace are shown separately, and the data location can be relocated with the original retained. Live settings are separate from restart-only values.
- Marcus: versioned records and typed storage preserve data across migrations, restore older versions, reject stale writes, index searchable content and delete expired trash with linked history. State written in SQLite transactions is committed or rolled back together.
- Meera: failed note saves keep drafts and request keys; a competing write returns conflict information, and resolving a conflict creates a new version.

See [GAP_LOG.md](GAP_LOG.md) for decisions and remaining manual acceptance. Tests are recorded in [VERIFICATION.md](VERIFICATION.md).

## Shared terms

- Record: a task or note with an ID and current version.
- Entity: typed persistent data for an event, conversation, message, workflow or memory.
- Version: an immutable snapshot of a saved state. Restore creates a new version.
- Request key: a stable identifier for an attempted write, reused only for an identical retry.
- Run ID: a unique identifier for local technical activity, correlated with a request ID when applicable.
- Source key: an identifier from a seed file used to avoid duplicate imports.
