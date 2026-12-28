# Lumi - Local Desktop Assistant

Lumi helps you manage tasks and notes locally. It uses React, TypeScript, FastAPI, SQLAlchemy and SQLite.

Milestone 1 (connection and settings) and Milestone 2 (tasks, notes and history) are implemented. Later milestones are not yet available.

## 1. Prerequisites

- Python 3.13 (tested), with SQLite FTS5/trigram support
- Node.js 20.19+ and npm
- PowerShell on Windows

## 2. Set up the project

Open PowerShell in the project root and run:

```powershell
python scripts/setup_env.py
python -m venv server/.venv
& ./server/.venv/Scripts/python.exe -m pip install -r server/requirements-lock.txt
cd client
npm ci
cd ..
```

The setup script creates `.env` with secure local credentials. It leaves an existing `.env` unchanged. Never commit this file.

## 3. Initialize the database

From the project root:

```powershell
cd server
& ./.venv/Scripts/python.exe -m alembic upgrade head
& ./.venv/Scripts/python.exe -m alembic current
```

The migration history is `b5911aa664c6` (initial schema), `b8f20a7504a2` (tasks, notes and tags), then `0005_m2_data_layer` (persistent M2 storage and search). The expected current revision is `0005_m2_data_layer (head)`.

Check schema alignment with `& ./.venv/Scripts/python.exe -m alembic check`. Keep applied migration files unchanged; do not run `alembic init` or create another initial revision. Back up an existing database before upgrading. When models change in the future, generate and review a new revision before applying it.

## 4. Run the application

Open two terminals in the project root.

**Terminal 1 - Backend**

```powershell
cd server
& ./.venv/Scripts/python.exe -m app.run
```

**Terminal 2 - Frontend**

```powershell
cd client
npm run dev
```

Open [Lumi](http://127.0.0.1:5173).

1. Enter the backend address `http://127.0.0.1:8000`.
2. Enter the `LOCAL_API_TOKEN` from your `.env` file.
3. Click **Connect**. Lumi creates a JWT session and opens Settings.

The JWT is verified after a reload. No email or password is required. The API documentation is available at [Swagger UI](http://127.0.0.1:8000/docs).

## 5. Use Lumi

- **Settings:** Test the connection, change safe settings, select a data folder or reset individual values. Restart the backend when indicated.
- **Tasks:** Create, edit, search, filter, complete and restore tasks.
- **Notes:** Edit freely, then click Save to create a version. Drafts remain in the browser session until saved or discarded. Click the document text to edit; use # for headings and 1. for numbered steps. Project and tag are editable badges. Use History to compare or restore older versions. Resolve conflicts with Keep mine, Take theirs or Combine.
- **Ctrl+K:** Open the command palette.

Port and data-folder changes take effect after restarting the backend. Save the changes, stop the backend with Ctrl+C, then run the backend command again. If the port changed, select **Change address** on the connection warning and connect to the new address with the same local token.

Choose a new, empty, or previously used Lumi data folder. Lumi copies the latest default SQLite database, settings and managed files at restart. The original remains intact; when returning to a previous folder, its old contents are backed up in a sibling `.lumi-relocation-backup-*` directory. Unrelated non-empty folders are rejected. A custom `DATABASE_URL` stays independent. If editing the path directly in `.env`, move or back up the original data manually before startup. Use `python -m app.run` without `--port` to keep the port editable in Settings.

Configuration precedence: command line, process environment, `.env`, settings file, built-in defaults. Safe settings reload without restart. Process overrides are read-only in Settings. Logs and run summaries are stored in `<data_folder>/logs/` and `<data_folder>/observability/runs/`.

## 6. Optional configuration

Edit `.env` to configure `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_API_KEY` and `LLM_MODEL`. See `.env.example` for all options. Set `LLM_API_KEY_REQUIRED=false` only for a local model server that needs no key.

No LLM is needed for M1 or M2. Model integrations are planned for later milestones.

Place the supplied icons, illustrations, brand files and tokens in their matching folders under `client/src/assets/`. Keep the original filenames and restart Vite. Install the supplied Inter font locally if available. Lumi does not download assets.

For an isolated demo database, original JSON validation, and the Swagger authorization and API examples, see [Seed data and Swagger](docs/SEED_DATA.md). Seed data is never added automatically at startup.

## 7. Test the project

**Backend** (from `server/`):

```powershell
& ./.venv/Scripts/python.exe -m pytest -q
& ./.venv/Scripts/python.exe -m ruff check app tests migrations
```

Migration tests use a temporary SQLite database and do not require the runtime `.env` or an existing application database. To run only the migration tests, use `python -m pytest -q tests/integration/test_migrations.py`. Keep the complete revision chain in `migrations/versions/` under version control.

**Frontend** (from `client/`):

```powershell
npm test
npm run lint
npm run build
```

For browser tests, install Chromium once with `npx playwright install chromium`, then run `npm run test:e2e`.

## 8. Troubleshooting

| Problem | Solution |
| --- | --- |
| Token rejected | Check `LOCAL_API_TOKEN` and remove extra spaces. |
| Backend unreachable | Start the backend and check its port. |
| Port already in use | Stop the previous server or change the port in `.env`. |
| Save returns 422 after an update | Stop the old backend, run migrations, and restart it. |
| Missing database tables | Run Alembic upgrade head from `server/`. |
| Cannot locate a revision | Compare `alembic current` with the committed migration history. Restore missing revisions; do not regenerate or stamp the database blindly. |
| Missing icons | Check the original assets folder and restart Vite. |
| API error | Check `<data_folder>/logs/app.log` using the request ID. |

## Project structure

- `client/` - React application, components and tests.
- `server/` - API, modules, schemas, database, migrations and tests.
- `scripts/` - Environment setup.
- `docs/` - Requirements and verification.

For the complete requirement mapping, see [M1-M2 acceptance](docs/M1_M2_ACCEPTANCE.md), [verification results](docs/VERIFICATION.md), [plan](docs/M1_M2_PLAN.md) and [gap log](docs/GAP_LOG.md).
