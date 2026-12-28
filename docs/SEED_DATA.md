# Seed data and Swagger

Seed data is optional, for development and tests only. No records are generated during normal startup. `server/fixtures/demo/` contains new fictional examples in the documented JSON format; it is not a reconstruction of the original seed pack.

## 1. Start an isolated Swagger demo

Stop any existing backend on port 8000. Open PowerShell in `server/`:

```powershell
$env:DATA_FOLDER = './data/swagger-demo'
$env:DATABASE_URL = 'sqlite:///./data/swagger-demo/lumi.db'
& ./.venv/Scripts/python.exe -m alembic upgrade head
& ./.venv/Scripts/python.exe -m app.modules.data.seed_data --source fixtures/demo --database data/swagger-demo/lumi.db
& ./.venv/Scripts/python.exe -m app.run
```

Re-running the import does not overwrite existing task/note edits or create duplicate source records. Demo port/path overrides are only for this terminal. After stopping the demo server, remove them before running the normal application:

```powershell
Remove-Item Env:DATA_FOLDER,Env:DATABASE_URL -ErrorAction SilentlyContinue
```

## 2. Authorize Swagger

Open `http://127.0.0.1:8000/docs`.

1. Click **Authorize** and enter the local API token from the project `.env` in `LocalAccessToken`.
2. Expand `POST /api/auth/session`, click **Try it out**, then **Execute**.
3. Copy its `access_token` value. Open **Authorize** again and paste it in `SessionJWT` (without the `Bearer` prefix).
4. Expand `GET /api/tasks` or `GET /api/notes` and execute. Search for `Beacon` or `Orion`.
5. Create with `POST /api/notes` using the example below. To update, use the returned ID and version, and a new request key. Retrying identical requests with the same key returns the original result.

```json
{
  "request_key": "swagger-create-demo-001",
  "data": {
    "title": "Review API response",
    "content": "Local test note",
    "project": "Demo",
    "tag": "testing"
  }
}
```

Do not commit tokens or JWTs. The session expires at the configured lifetime. Events, conversations, workflows and memory have M2 repository storage, not later-milestone endpoints.

## 3. Validate the supplied JSON files

Place the original seed directory under the project root as `seed-data/`. From `server/`:

```powershell
& ./.venv/Scripts/python.exe -m app.modules.data.seed_data --source ../seed-data
```

The command validates tasks/tasks.json, notes/notes.json, calendar/events.json and conversations/*.json. To import, provide `--database` with an explicitly migrated development database. The supplied PDF contains truncated records; it is not a complete machine-readable dataset. Original tags and source metadata are retained; the current UI displays one bounded tag field. Incognito conversations are not imported. CSV, ICS, unrelated folders and later-milestone data formats are not handled by this M2 importer.

For a large list test, while using a development database, run `python -m app.modules.records.record_seed --count 3000`. Use the virtual environment interpreter if it is not activated.
