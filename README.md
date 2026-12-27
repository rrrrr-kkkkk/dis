# Lumi — Local Desktop Assistant · Milestones 1–2

Lumi is a local-first React 19 / TypeScript interface backed by FastAPI, SQLAlchemy, SQLite and Alembic. M1 provides the backend connection screen, token-based JWT sessions, application shell, connection status, runtime settings, and light/dark/system theme. M2 adds persistent tasks and notes, server-side search and paging, note versions, conflict resolution, archive and trash. Features from later milestones are disabled until implemented.

## 1. Getting started

Lumi uses a self-contained client/server directory structure. Run the setup instructions from the project root. Keep the versioned migration configuration under `server/migrations/` in source control. Generated environments, SQLite databases, build outputs, caches, logs and `.env` are excluded from source control. The Connect screen creates a revocable local session without requiring an account.

### Prerequisites

- Python 3.11 or newer (on Windows, ensure `python --version` works).
- Node.js 20.19+ or a supported newer LTS release and npm.
- PowerShell (Windows). For macOS/Linux see the manual commands below.
- One-time package installation requires registry access. Running Lumi afterwards is local-only. Browser tests also require locally installed Playwright Chromium.

### Original assets

Place your supplied original icons, illustrations, brand files and `tokens.css` in `client/src/assets/icons`, `client/src/assets/illustrations`, `client/src/assets/brand`, and `client/src/assets/tokens`. Keep filenames and contents unchanged; the central Vite asset loader discovers the files dynamically. Restart Vite (or rebuild) after adding them. Images and icons are never downloaded by the application. Until you add the originals, the UI displays text instead of missing icons/logo, and uses the exact preview colour declarations extracted from the supplied UI design document. The preview file is not the original token pack. Inter is requested from local system fonts; exact Inter rendering requires it to be installed locally or supplied as an authorized local font. No external fonts are fetched.

## 2. Windows setup from the project root

Open PowerShell in this project directory and run:

```powershell
python scripts/setup_env.py
python -m venv server/.venv
& ./server/.venv/Scripts/python.exe -m pip install -r server/requirements-dev.txt
cd client
npm install
cd ..
```

Alternatively, `powershell -ExecutionPolicy Bypass -File scripts/setup.ps1` performs these setup steps, with no change to system-wide execution policy. Setup generates random local secrets in `.env` without printing them. Do not commit that file. Retain the generated `package-lock.json` and use `npm ci` for subsequent installations.

For macOS/Linux substitute `python3` for `python` and `server/.venv/bin/python` for `server/.venv/Scripts/python.exe`.

## 3. Alembic — initialize the fresh database yourself

From the project root:

```powershell
cd server
& ./.venv/Scripts/python.exe -m alembic upgrade head
& ./.venv/Scripts/python.exe -m alembic current
```

`upgrade head` applies the included versioned schema. The local DB is generated under `server/data/`. All versioned migration files must be retained. Revision `0003_records` adds tasks, notes, note history and retry request keys. Revision `0002_local_sessions` adds an account-independent JWT session table; legacy account tables remain intact for existing databases, but the account endpoints are disabled. Do not edit applied revisions. Back up an existing database before migrating. Do not run `alembic init migrations` because migration initialization is already provided.

When you add or update a SQLAlchemy model in a future milestone:

```powershell
& ./.venv/Scripts/python.exe -m alembic revision --autogenerate -m "describe schema change"
# Review generated revision before applying it.
& ./.venv/Scripts/python.exe -m alembic upgrade head
```

To test a downgrade on a **disposable test database only** (downgrading can delete real data): `python -m alembic downgrade -1`. The integration test uses a temporary SQLite database and verifies upgrade/downgrade automatically.

## 4. Start Lumi

Terminal 1 (project root):

```powershell
cd server
& ./.venv/Scripts/python.exe -m app.run
```

Terminal 2 (project root):

```powershell
cd client
npm run dev
```

Open `http://127.0.0.1:5173`. The backend is `http://127.0.0.1:8000` by default. Swagger API documentation is `http://127.0.0.1:8000/docs` and schema is `/openapi.json`. Swagger assets are served by the backend locally. Open `.env` in a local text editor and enter the **LOCAL_API_TOKEN** value in Connect. JWT_SECRET is server-only. If the port changes, use the new address in Connect. `API_HOST` must remain loopback.

1. Connect with your local backend address and token.
2. Select Connect. The backend validates the local access token and issues a short-lived JWT.
3. Settings opens directly. Test the connection and change safe settings.
4. Optional: configure a model using the provider-neutral LLM settings below and restart the server. M1 reports whether the configuration is complete; it does not invoke a model.

## 5. Architecture and API

```text
client/src/
  assets/                      original supplied assets, single source
  app/                         Redux store, RTK Query, global state
  components/                  atoms → molecules → organisms → templates
  modules/                     feature validation and related logic
  pages/                       route-level screens
  styles/                      global styles and documented preview tokens
  types/                       manually written API contracts
  utils/                       asset discovery, local address validation
server/app/
  config/                      app, security, CORS, logging configuration
  db/                          SQLAlchemy engine, session, Base
  modules/                     controller/service/repository per feature
  models/                      shared SQLAlchemy database entities
  schemas/                     Pydantic validation and response contracts
  errors/                      custom exceptions and centralized handlers
  middleware/                  request IDs, redacted request logging
  utils/                       JWT creation and validation
server/migrations/             Alembic source revisions
server/tests/                  unit and integration tests
client/tests/                  Vitest and Playwright tests
scripts/                       portable environment and installation helpers
docs/                          M1/M2 requirement traceability
```

| Endpoint | Authentication | Purpose |
| --- | --- | --- |
| GET `/api/connection` | Local API token | Validate connection and report missing LLM key |
| POST `/api/auth/session` | Local API token | Create an expiring, revocable JWT session |
| GET `/api/auth/session` | Local API token + JWT | Validate session and return connection status |
| DELETE `/api/auth/session` | Local API token + JWT | Revoke the current session |
| GET/PATCH `/api/settings` | Local API token + JWT | Read/update safe runtime settings |
| POST `/api/settings/folder` | Local API token + JWT | Open a native directory chooser without saving changes |

All requests use one RTK Query base layer with a loopback-only URL allowlist, token headers, abort signals, bounded timeouts, no redirects and friendly error mapping. The backend address, local API token and JWT are kept in browser sessionStorage (cleared by Forget this token; never in URLs or logs). On page reload, the application restores the saved credentials into Redux, blocks protected screens behind a loading state, and validates the existing JWT through GET /api/auth/session before opening the app. A rejected or expired JWT is removed; the local access token remains prefilled for explicit reconnection. If the backend is unreachable, the app retains the session and offers retry while keeping protected screens closed. No new JWT is silently created on reload, and authentication credentials are never persisted in localStorage. Disconnect removes the JWT; Forget this token clears both credentials. Browser-accessible session storage requires trusted local scripts and browser extensions. Redux DevTools are disabled to avoid exposing sensitive action data. JWT signature, issuer, audience, subject, expiry and database session verification, session revocation and a single-process session creation rate limit are included. Protected requests require both the local API token and Bearer JWT. Disconnect revokes the active JWT when the backend is reachable; Forget this token also clears the browser session credential. If offline, local credentials can be cleared but the server-side session expires at its configured expiry. No email or password is required. Use only trusted local browser extensions and bind only to loopback. Do not expose this local app on a public interface. Multi-user network deployment would need separate security review, TLS, distributed rate limiting and managed secret handling.

## 6. Configuration and logging

### LLM configuration

Model configuration is independent of the local application access token and JWT secret. The server does not hardcode a provider, key, endpoint or model.

| Environment variable | Purpose |
| --- | --- |
| `LLM_PROVIDER` | Provider identifier used by the model gateway |
| `LLM_BASE_URL` | Base URL of the selected model API/server |
| `LLM_API_KEY` | API credential, if required |
| `LLM_MODEL` | Model identifier understood by the provider |
| `LLM_FALLBACK_MODELS` | JSON array of fallback model identifiers |
| `LLM_API_KEY_REQUIRED` | `true` for authenticated APIs, `false` for a trusted local server that requires no key |

Specify values for the selected provider in `.env`. Model availability and protocol-specific adapters will be implemented with the model gateway in a later milestone; setting a URL alone does not make arbitrary provider protocols compatible. M1 never sends the credential to the frontend or contacts a model API.

`.env.example` lists supported values. The Settings screen validates and saves allowlisted non-secret settings. Settings with source `file` are persisted to `server/data/settings.json`. Safe settings already defined in `.env` are updated in that file; API port and data folder are also saved there and marked restart pending until the backend restarts. The API never exposes or updates credentials through this endpoint. Process environment and command-line overrides take precedence and are read-only in the UI. Launch with `python -m app.run --port 8001` for an optional command-line port override. Changing the data folder chooses the settings/data location for the next launch; it does not move existing files or change `DATABASE_URL`. Max parallel jobs is stored for the future jobs milestone; no scheduler is started in M1. The briefing time is configured now; actual reminders are later scope. The browser uses the configured request timeout for normal calls, with the M1 connect test capped at eight seconds.

Press Ctrl+K (or Cmd+K) to open the command palette. Search available commands, use arrow keys to navigate, Enter to execute and Escape to close. The header displays the local connection address and today's USD usage; M1 does not invoke models, so its usage is zero. Connected session status is checked every 15 seconds, with 5-second retries when the backend is unreachable. An expired or revoked JWT returns the user to Connect. The JWT expiry is configured through JWT_EXPIRE_MINUTES.

The command palette also searches individual runtime settings and focuses the selected field. For Data folder, use **Browse** to open the operating system's folder chooser on the backend host. The chooser requires a desktop session and Python's Tkinter support. If it is unavailable, enter the path manually. A selected directory is staged in the form until Save changes is pressed; the new data folder applies after restarting the backend.

Request IDs, route templates, response status and duration appear in rotating `server/logs/app.log` and the console. Request bodies, headers, query values, tokens, passwords and LLM keys are deliberately not logged. If requests fail, use the request ID and status to troubleshoot.

## 7. Test, lint and build

Backend from `server/`:

```powershell
& ./.venv/Scripts/python.exe -m pytest -q --cov=app --cov-report=term-missing
& ./.venv/Scripts/python.exe -m ruff check app tests
```

Client from `client/`:

```powershell
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Tests do not require an LLM or internet after dependencies and Chromium are installed. Backend tests use isolated temporary databases. The browser E2E test mocks responses from the permitted local backend, verifies bad connection/token, JWT session creation, reload verification and disconnect, and the no-external-request condition. A release requires the full suite, client build and a live integration smoke test to pass. See `docs/VERIFICATION.md` for the current verification status.

## 8. Troubleshooting

- **Token rejected:** compare `.env` LOCAL_API_TOKEN with your entry (no trailing spaces). Restart backend if you changed the token.
- **Backend unreachable:** ensure backend terminal is running, use correct address/port and run migrations first. Verify CORS allows `http://127.0.0.1:5173`.
- **Slow reply:** use cancel or retry; timeout is distinct from offline.
- **LLM key missing:** set `LLM_API_KEY` in `.env` and restart; no key is necessary for M1 tests. Complete `LLM_PROVIDER`, `LLM_BASE_URL` and `LLM_MODEL` as appropriate.
- **Missing tables:** run `alembic upgrade head` from `server/`.
- **Missing original icons or logo:** place originals in `client/src/assets/`, restart/rebuild. Text labels remain usable. No invented SVGs are included.
- **Changed configuration:** restart server for fields marked Needs restart. Reconnect with the new address if the API port changes. Run `npm run build` again after changing asset files.

See `docs/M1_REQUIREMENTS.md` for what is in scope, decisions and current verification limitations.


## Milestone 2 - Tasks and notes

Open Tasks or Notes in the sidebar after connecting. Create a record, filter and sort it, or use search and paging. Notes autosave after an 800 ms editing pause after initial creation; tasks use explicit Save. A failed save retains the draft and retries using the same request key. When a stale version is rejected, select Keep mine, Take theirs, or Combine. Restoring a note version creates a new version. Archived and trashed records are restorable; trash expires after 30 days and is physically cleared on the next successful record mutation. Tasks use local IST due times. The record data layer targets SQLite.

To load optional synthetic development data after upgrading the database, run from `server/`:

```powershell
& ./.venv/Scripts/python.exe -m app.modules.records.record_seed --count 25
```

This adds 25 tasks and 25 notes. For a larger local paging test, use `--count 1000`. Repeating the command skips existing seed request keys; it does not overwrite edited sample records. The seed command is optional and must be run against the intended development database. No demonstration records are created automatically.

The reset icon at the end of each Settings row stages only that field's built-in value. Save changes persists the value through the existing settings endpoint; Discard cancels staged edits. Process and command-line overrides remain locked. Test connection does not change settings.

See `docs/M2_REQUIREMENTS.md` for the feature checklist, API contract and limitations.







1. SettingsPage.tsx
Path:
client/src/pages/SettingsPage/SettingsPage.tsx


Step 1: Import add karo
Existing imports ke saath:
import { assetUrl } from '../../utils/assetLoader';


Step 2: Default values define karo
Existing const labels ke neeche, SettingsForm function ke bahar:
const defaultValues: Record<SettingKey, string> = {
  request_timeout_seconds: '30',
  log_level: 'info',
  daily_briefing_time: '07:30',
  max_parallel_jobs: '2',
  api_port: '8000',
  data_folder: 'data',
};


Step 3: Reset function add karo
SettingsForm ke andar existing change() function ke neeche:
function resetRow(row: SettingValue) {
  if (!row.editable || busy) return;

  setNotice('');

  if (row.key === 'data_folder') {
    setFolderMessage('');
  }

  const value = defaultValues[row.key];

  if (String(row.value) === value) {
    setDraft(old => {
      const next = { ...old };
      delete next[row.key];
      return next;
    });

    setErrors(old => ({
      ...old,
      [row.key]: ''
    }));
  } else {
    change(row.key, value);
  }
}


Step 4: Existing When it applies column replace karo
rows.map() ke andar last <td> search karo, jisme Applies now aur Needs restart likha hua hai.

Sirf us <td> ko isse replace karo:
<td>
  <div className={styles.applyCell}>
    <Badge
      dot
      tone={row.needs_restart ? 'warning' : 'success'}
    >
      {
        row.pending_restart
          ? 'Restart pending'
          : row.needs_restart
            ? 'Needs restart'
            : 'Applies now'
      }
    </Badge>

    <Button
      variant="quiet"
      className={styles.resetIcon}
      title="Reset to default"
      aria-label={`Reset ${labels[row.key]} to default`}
      disabled={
        !row.editable ||
        busy ||
        String(draft[row.key] ?? row.value) ===
          defaultValues[row.key]
      }
      onClick={() => resetRow(row)}
    >
      {assetUrl('icons', 'rotate-ccw.svg')
        ? <Icon name="rotate-ccw" size={16} />
        : <span aria-hidden="true">↶</span>}
    </Button>
  </div>
</td>


2. SettingsPage.module.scss
Path:
client/src/pages/SettingsPage/SettingsPage.module.scss


File ke last mein ye CSS add karo:
.applyCell {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.applyCell .resetIcon {
  min-width: 28px;
  min-height: 28px;
  width: 28px;
  height: 28px;
  padding: 2px;
  flex: none;
  border-radius: 6px;
  color: var(--text-2);
}

.applyCell .resetIcon:hover:not(:disabled) {
  color: var(--primary-text);
}


Expected result
Discard

Save changes


Setting	Value	When it applies
Request timeout	30	Applies now
Log level	INFO	Applies now
API port	8000	Needs restart
Bas itna hi karna hai. Icon tumhare existing client/src/assets/icons/rotate-ccw.svg se automatically load hoga.

Koi Alembic command, backend change ya dependency installation nahi karni hai. Icon click karne se default value input mein aayegi aur existing Save changes se persist hogi.