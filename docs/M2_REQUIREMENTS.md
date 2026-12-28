# M2 - Tasks, notes and history

Sources: `Local Desktop Assistant Backend and Agent Layer.pdf`, pages 3-4; UI assignment PDF page 4; UI design document pages 22-26; Seed Data Reference Document.

| Requirement | Implementation |
| --- | --- |
| Backend search, sort, filters, paging | SQLite FTS5 trigram and short literal search, stable sort, up to 250 items per page |
| Create/edit validation | Pydantic record schemas and Zod form validation |
| Notes save and version history | Version snapshot transaction; explicit Save; side-by-side line comparison; restore creates new version |
| Deleted and old items | Trash and Archive tabs; restore; 30-day trash expiration |
| Changed elsewhere | Optimistic version conflict response with current server record; keep mine, take theirs, combine |
| Retried save never duplicates | Unique request key and payload fingerprint stored transactionally; same-key replay |
| Long lists | Custom windowed list; bounded render count and server-side paging |
| Data seed | Opt-in fictional demo and original JSON importer; no runtime hardcoded data |
| Persistent entities and linking | DataRepository, typed event/conversation/message/workflow/memory storage; conversation cascade and linked version cleanup |
| Unified search | Repository-level search across active tasks, notes and messages |

## API

All routes use both local access token and JWT. `/api/tasks` and `/api/notes` support GET list and POST create. GET/PATCH `/{id}` read or edit the item; POST `/{id}/action` archives, trashes, restores, or restores a note version. GET `/api/notes/{id}/history` lists snapshots. Save operations include a request key; changes to existing records also include the expected version. A stale version returns HTTP 409 with `details.current`.

## Decisions

- User preference: notes use explicit Save instead of the design page 23 autosave behaviour. Pausing, typing or leaving a field never writes to the database. Unsaved drafts remain recoverable in sessionStorage; history only changes after a confirmed Save.

- SQLite is the target database. A serialized write transaction protects version and request-key checks. Idempotency responses and note snapshots are stored in the local database. Expired trash is hidden immediately and purged, including snapshot content, on the next successful record write.
- Drafts and uncertain request keys are kept in sessionStorage for the same tab and backend address. Closing the tab ends draft recovery. The backend holds saved records. The user must confirm discarding an unsaved draft in an in-app dialog. An uncertain save must be retried before discarding its request key.
- Task due times use IST; the calendar/time-zone helper and recurrence belong to M3.
- Seed PDF examples are available, but the original complete JSON files are not. The opt-in demo fixtures are explicitly fictional; see SEED_DATA.md.

- Retention maintenance from `server/`: `python -m app.modules.data.retention` previews expired rows; adding `--apply` deletes eligible trash and linked history. Active and archived records are retained. Use a backup before applying permanent cleanup. Later-milestone backup erasure is not included.
- Original icon, illustration, and font files are required for final asset fidelity. The UI uses existing local asset loader and token-based fallback.
- Optional keyboard shortcuts and delete undo are not required for M2; trash restoration is available.

## UI checks

- Page 23 uses inline title, project and one optional tag (up to 100 characters), with a document preview and click-to-edit text. Headings and numbered lists use simple plain-text markers; no external editor library or HTML injection. Tags are persisted, included in history and conflict resolution, and searchable by the backend. Existing records have an empty tag.
- Revision `b8f20a7504a2` includes the optional tag column. Revision `0005_m2_data_layer` adds storage, search indexes and existing-record history backfill without changing the original revisions. Legacy request fingerprints remain compatible for empty tags. In-flight manual save preserves newer edits.

- Notes tabs display backend counts independent of the active search; page links request a new backend page.
- Trash, version restore and draft discard use themed confirmation dialogs with keyboard cancellation. Successful actions show an inline status message.
- Pin and unpin edit the note and use the same explicit Save and version checks. Conflict differences are highlighted in a modal and the combined result is editable. Unresolved conflicts are retained with the draft in sessionStorage. Non-overlapping line edits can be suggested; overlapping edits retain the local line for review. History uses the latest backend version as current and formats saved timestamps in IST.

## Validation boundaries

- The API rejects invalid local date/time formats, unsupported enum values, invalid IDs, missing update versions, ambiguous state/restore actions and out-of-range query parameters.
- Forms reject invalid input before submission. Save responses are validated before accepting them; a malformed response or uncertain server failure retains the original request key for safe retry.

## Tests

Server tests cover validation, authentication, paging, literal search, concurrent duplicate retries, optimistic conflicts, archive/trash/restore, note history, expired trash and opt-in seeding. Frontend unit tests cover the custom windowed list, validation, diff, explicit Save, failed save retry and conflict. See VERIFICATION.md for execution results.
