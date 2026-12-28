# M1-M2 decisions and remaining checks

| Area | Decision or boundary |
| --- | --- |
| Local access | Retain the existing local token-to-JWT flow. Legacy account tables remain only for migration compatibility; there is no account UI. |
| Data relocation | Copy to an empty/new destination on restart, retain original, never silently overwrite a non-empty directory. A custom database URL is independent. |
| M2 storage | Store future entity types in a typed, versioned repository; calendar/file APIs, assistant logic, and workflow execution are not M2. |
| Retention | Trash expires after 30 days. Active and archived records are retained. Conversation purge cascades to messages and their history. No permanent backup erasure claim; that is later security work. |
| Conflict policy | Require the current version; the client chooses or combines note changes, then submits a new revision. |
| Seed data | Separate generated fictional demo and original JSON import. Original pack is not available; unmatched formats must be validated against actual files. |
| Manual save | Preserve explicit Save instead of the autosave shown in the original UI design. |
| Optional stretch | Delete undo shortcuts are not included. Archive/trash restore and Ctrl+K are implemented. |
| Visual fidelity | Original asset files and Inter font are not present here; no replacement external assets are used. |
| Accessibility | Keyboard improvements and responsive styles are implemented. Full screen-reader and contrast/accessibility audit remains a manual acceptance check. |
| Desktop | Native folder picker uses a mocked automated test. Verify actual operating-system dialog with the supplied assets and real desktop environment. |
