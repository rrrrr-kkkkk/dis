# Lumi - Local Desktop Assistant

Lumi helps you manage tasks and notes locally. It uses React, TypeScript, FastAPI, SQLAlchemy and SQLite.

Milestone 1 (connection and settings) and Milestone 2 (tasks, notes and history) are implemented. Later milestones are not yet available.

## 1. Prerequisites

- Python 3.11+
- Node.js 20.19+ and npm
- PowerShell on Windows

## 2. Set up the project

Open PowerShell in the project root and run:

```powershell
python scripts/setup_env.py
python -m venv server/.venv
& ./server/.venv/Scripts/python.exe -m pip install -r server/requirements-dev.txt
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

The expected revision is `0004_note_tag (head)`. Keep the existing migration files and back up your database before future migrations. When models change, run `& ./.venv/Scripts/python.exe -m alembic revision --autogenerate -m "schema update"` from `server/`, review the revision, and run upgrade head.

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

Changing the data folder does not move existing files or change `DATABASE_URL`.

## 6. Optional configuration

Edit `.env` to configure `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_API_KEY` and `LLM_MODEL`. See `.env.example` for all options. Set `LLM_API_KEY_REQUIRED=false` only for a local model server that needs no key.

No LLM is needed for M1 or M2. Model integrations are planned for later milestones.

Place the supplied icons, illustrations, brand files and tokens in their matching folders under `client/src/assets/`. Keep the original filenames and restart Vite. Install the supplied Inter font locally if available. Lumi does not download assets.

Optional sample data (run from `server/` on a development database):

```powershell
& ./.venv/Scripts/python.exe -m app.modules.records.record_seed --count 25
```

## 7. Test the project

**Backend** (from `server/`):

```powershell
& ./.venv/Scripts/python.exe -m pytest -q
& ./.venv/Scripts/python.exe -m ruff check app tests
```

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
| Missing icons | Check the original assets folder and restart Vite. |
| API error | Check `server/logs/app.log` using the request ID. |

## Project structure

- `client/` - React application, components and tests.
- `server/` - API, modules, schemas, database, migrations and tests.
- `scripts/` - Environment setup.
- `docs/` - Requirements and verification.

For more details, see [M1 requirements](docs/M1_REQUIREMENTS.md), [M2 requirements](docs/M2_REQUIREMENTS.md) and [verification results](docs/VERIFICATION.md).
