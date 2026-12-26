# Lumi — Complete Project Setup, Architecture & Development Guide

This guide combines the official **Local Desktop Assistant (Lumi)** rules with a clean, modular **MVC architecture** (`server/`), **Atomic Design** (`client/`) with **SCSS & CSS Modules**, `.env`, `.gitignore`, database migrations, logging, Swagger API docs, global settings, model switching, and strict asset/colour rules.

---

## 1. Golden Rules (Must Follow Everywhere)

1. **Dynamic Assets Only (`Lumi_Assets/`):**
   - Never hardcode SVG paths, copy-paste raw icons, or use external CDN icons/images.
   - Always load icons, brand logos, and illustrations dynamically from `client/src/assets/` (copied from `Lumi_Assets/`).
   - Keep SVG icons using `currentColor` so Light and Dark themes switch automatically.
2. **Exact Colours Only (`tokens.css` + SCSS Modules):**
   - Use **only** the CSS variables from `tokens.css` (e.g., `var(--bg-base)`, `var(--primary)`, `var(--text)`).
   - **Never** hardcode extra hex values or install Tailwind/MUI/Bootstrap/Ant/Chakra/Radix.
   - Every component gets its own **`.module.scss`** file.
3. **Local Only:**
   - No external web fonts, analytics, CDN scripts, or remote images.
4. **No Single Giant File:**
   - Split server code by **feature/module** using a simple **MVC pattern**.
   - Split client UI strictly using **Atomic Design** (`atoms/` → `molecules/` → `organisms/` → `templates/` → `pages/`) so every component has one clear job.
5. **Global & Model Switching:**
   - Keep a **Global Settings / Config** layer (theme, language/locale, timezone `IST`, API base URL, dry-run mode) and a **Dynamic Model Switcher** (default model + fallback order + live availability check) editable from the UI.

---

## 2. Clean Modular Folder Structure (`server/` MVC + `client/` Atomic Design & SCSS)

```text
lumi-assistant/
├── .env.example                 # Template for environment variables (commit this)
├── .env                         # Actual secrets & keys (NEVER commit)
├── .gitignore                   # Ignore .env, logs, venv, node_modules, db files
├── README.md                    # One-command start guide for strangers
│
├── server/                      # Python Backend (FastAPI / MVC per module)
│   ├── app/
│   │   ├── main.py              # App entry point, Swagger (/docs), CORS, routers
│   │   ├── core/
│   │   │   ├── config.py        # Reads .env (Global settings, port, token, model defaults)
│   │   │   ├── logger.py        # File + console logger -> writes to logs/app.log
│   │   │   ├── database.py      # DB engine & session setup
│   │   │   └── security.py      # Token auth, redaction, allowed-folder guard
│   │   ├── modules/             # Feature-wise MVC modules
│   │   │   ├── tasks/
│   │   │   │   ├── model.py     # DB Table (SQLAlchemy)
│   │   │   │   ├── schema.py    # Request/Response validation (Pydantic)
│   │   │   │   ├── service.py   # Business logic
│   │   │   │   └── controller.py# API Routes (FastAPI router)
│   │   │   ├── notes/           # (model, schema, service, controller)
│   │   │   ├── calendar/        # (model, schema, service, controller)
│   │   │   ├── files/           # (model, schema, service, controller)
│   │   │   ├── chat/            # Streaming + reconnect
│   │   │   ├── jobs/            # Queue, retries, reminders
│   │   │   ├── models_mgmt/     # Providers, prices, default model switch & fallback
│   │   │   ├── knowledge/       # Indexing, RAG, contradictions, quality
│   │   │   ├── runs/            # Timeline, resume, replay, branch, memory
│   │   │   ├── safety/          # Approvals, dry run, rules, audit log, privacy
│   │   │   ├── workflows/       # Builder, versions, triggers, undo
│   │   │   └── settings/        # Global runtime settings (applies now / needs restart)
│   │   └── tests/               # Server unit & API tests
│   ├── migrations/              # Database migrations (Alembic)
│   ├── alembic.ini
│   ├── logs/
│   │   └── app.log              # All runtime, API, error, and audit logs
│   └── requirements.txt
│
└── client/                      # React 19 + TypeScript (Strict) + Vite + SCSS
    ├── public/
    ├── src/
    │   ├── main.tsx
    │   ├── App.tsx
    │   ├── assets/              # Copied from Lumi_Assets/ (NEVER hardcode elsewhere)
    │   │   ├── icons/           # 79 SVG icons
    │   │   ├── illustrations/   # 11 SVG + @2x PNG illustrations
    │   │   ├── brand/           # logo-mark, logo-full, favicon
    │   │   └── tokens/
    │   │       └── tokens.css   # Exact Light & Dark design tokens
    │   ├── styles/              # Global SCSS & reusable mixins
    │   │   ├── _mixins.scss     # Flex, focus ring, scrollbar, truncate mixins
    │   │   └── global.scss      # Imports tokens.css + base reset + typography
    │   ├── app/
    │   │   ├── store.ts         # Redux Toolkit + RTK Query store
    │   │   ├── apiSlice.ts      # Single API layer (token, timeout, cancel, error mapping)
    │   │   └── globalSlice.ts   # Global state (theme, dryRun, activeModel, timezone)
    │   ├── components/          # STRICT ATOMIC DESIGN SYSTEM (.tsx + .module.scss)
    │   │   ├── atoms/           # Smallest indivisible UI parts (from Page 11)
    │   │   │   ├── Icon/            # Icon.tsx + Icon.module.scss (Dynamic SVG loader)
    │   │   │   ├── Button/          # Button.tsx + Button.module.scss
    │   │   │   ├── Input/           # Input.tsx + Input.module.scss
    │   │   │   ├── Select/          # Select.tsx + Select.module.scss
    │   │   │   ├── Checkbox/        # Checkbox.tsx + Checkbox.module.scss
    │   │   │   ├── Toggle/          # Toggle.tsx + Toggle.module.scss
    │   │   │   ├── Badge/           # Badge.tsx + Badge.module.scss
    │   │   │   ├── Chip/            # Chip.tsx + Chip.module.scss
    │   │   │   ├── Kbd/             # Kbd.tsx + Kbd.module.scss
    │   │   │   ├── Avatar/          # Avatar.tsx + Avatar.module.scss
    │   │   │   └── Skeleton/        # Skeleton.tsx + Skeleton.module.scss
    │   │   ├── molecules/       # Atoms combined (from Pages 12 & 13)
    │   │   │   ├── SearchFilterBar/ # SearchFilterBar.tsx + SearchFilterBar.module.scss
    │   │   │   ├── Tabs/            # Tabs.tsx + Tabs.module.scss
    │   │   │   ├── SegmentedControl/# SegmentedControl.tsx + SegmentedControl.module.scss
    │   │   │   ├── KeyValueList/    # KeyValueList.tsx + KeyValueList.module.scss
    │   │   │   ├── DateTimeZoneField/ # DateTimeZoneField.tsx + DateTimeZoneField.module.scss
    │   │   │   ├── Pagination/      # Pagination.tsx + Pagination.module.scss
    │   │   │   ├── FormField/       # FormField.tsx + FormField.module.scss
    │   │   │   ├── Toast/           # Toast.tsx + Toast.module.scss
    │   │   │   ├── Banner/          # Banner.tsx + Banner.module.scss
    │   │   │   ├── ProgressBar/     # ProgressBar.tsx + ProgressBar.module.scss
    │   │   │   ├── ConfirmDialog/   # ConfirmDialog.tsx + ConfirmDialog.module.scss
    │   │   │   └── EmptyErrorPanel/ # EmptyErrorPanel.tsx + EmptyErrorPanel.module.scss
    │   │   ├── organisms/       # Complex reusable sections (from Pages 14–18)
    │   │   │   ├── AppShell/        # AppShell.tsx + AppShell.module.scss
    │   │   │   ├── ChatBlocks/      # MessageBubble, ToolCard, Composer + .module.scss
    │   │   │   ├── WindowedList/    # WindowedList.tsx + WindowedList.module.scss
    │   │   │   ├── JobRow/          # JobRow.tsx + JobRow.module.scss
    │   │   │   ├── RunTimeline/     # RunTimeline.tsx + RunTimeline.module.scss
    │   │   │   ├── DiffViewer/      # DiffViewer.tsx + DiffViewer.module.scss
    │   │   │   ├── HistoryRow/      # HistoryRow.tsx + HistoryRow.module.scss
    │   │   │   ├── CalendarEventChip/# CalendarEventChip.tsx + CalendarEventChip.module.scss
    │   │   │   ├── Charts/          # Line, RangeBar, Sparkline + .module.scss
    │   │   │   └── WorkflowCanvasKit/# Node cards & link types + .module.scss
    │   │   └── templates/       # Page layouts (wires organisms into slots)
    │   │       ├── AppLayout/       # AppLayout.tsx + AppLayout.module.scss
    │   │       ├── SplitPaneLayout/ # SplitPaneLayout.tsx + SplitPaneLayout.module.scss
    │   │       └── AuthLayout/      # AuthLayout.tsx + AuthLayout.module.scss
    │   ├── pages/               # Screen-level pages (one per route, minimal logic)
    │   │   ├── ConnectPage/     # ConnectPage.tsx + ConnectPage.module.scss
    │   │   ├── SettingsPage/    # SettingsPage.tsx + SettingsPage.module.scss
    │   │   ├── TasksPage/       # TasksPage.tsx + TasksPage.module.scss
    │   │   ├── NotesPage/       # NotesPage.tsx + NotesPage.module.scss
    │   │   ├── CalendarPage/    # CalendarPage.tsx + CalendarPage.module.scss
    │   │   ├── FilesPage/       # FilesPage.tsx + FilesPage.module.scss
    │   │   ├── ChatPage/        # ChatPage.tsx + ChatPage.module.scss
    │   │   ├── JobsPage/        # JobsPage.tsx + JobsPage.module.scss
    │   │   ├── ModelsPage/      # ModelsPage.tsx + ModelsPage.module.scss
    │   │   ├── DocumentsPage/   # DocumentsPage.tsx + DocumentsPage.module.scss
    │   │   ├── RunsPage/        # RunsPage.tsx + RunsPage.module.scss
    │   │   ├── SafetyPage/      # SafetyPage.tsx + SafetyPage.module.scss
    │   │   ├── WorkflowsPage/   # WorkflowsPage.tsx + WorkflowsPage.module.scss
    │   │   └── MonitoringPage/  # MonitoringPage.tsx + MonitoringPage.module.scss
    │   └── utils/
    │       └── dateHelper.ts    # Single module for all date/timezone/repeat logic
    └── package.json
```

---

## 3. Atomic Design & SCSS Rules (Keep It Simple & Clean)

| Level | Folder | Rule |
| :--- | :--- | :--- |
| **Atoms** | `client/src/components/atoms/<Name>/` | `<Name>.tsx` + `<Name>.module.scss`. No API calls, no business logic. Pure UI + `tokens.css` variables only. |
| **Molecules** | `client/src/components/molecules/<Name>/` | Combine 2+ atoms (e.g., `FormField` = Label + `Input` + Error text). Still reusable everywhere. |
| **Organisms** | `client/src/components/organisms/<Name>/` | Distinct UI sections built from molecules & atoms (e.g., `AppShell`, `DiffViewer`, `Composer`). |
| **Templates** | `client/src/components/templates/<Name>/` | Page skeleton / layout structure without real data. |
| **Pages** | `client/src/pages/<Name>/` | Connect templates & organisms to Redux/RTK Query API data. |
| **Global SCSS** | `client/src/styles/` | `_mixins.scss` for reusable SCSS mixins; `global.scss` imports `tokens.css`. |

---

## 4. Essential Setup Files

### A. `.gitignore`
```gitignore
# Environment & secrets
.env
.env.local
.env.*.local
*.key
*.pem

# Logs & databases
logs/
*.log
*.db
*.sqlite
*.sqlite3

# Python
__pycache__/
*.py[cod]
.venv/
venv/
.pytest_cache/

# Node / Client
node_modules/
dist/
build/
coverage/
.vite/

# OS & Editors
.DS_Store
Thumbs.db
.vscode/
.idea/
```

### B. `.env.example` (Copy to `.env` and fill real values)
```env
# App & Server
APP_NAME=Lumi
APP_ENV=development
API_HOST=127.0.0.1
API_PORT=8000
LOCAL_API_TOKEN=change-me-to-a-strong-local-token
REQUEST_TIMEOUT_SECONDS=30
LOG_LEVEL=info
LOG_FILE=logs/app.log

# Database
DATABASE_URL=sqlite:///./lumi.db

# Data & Security
DATA_FOLDER=./LumiData
MAX_PARALLEL_JOBS=2
DAILY_BRIEFING_TIME=07:30

# Default Models & Fallback
DEFAULT_MODEL=gpt-4o
FALLBACK_MODELS=claude-sonnet,gpt-4o-mini
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
LOCAL_MODEL_URL=http://127.0.0.1:11434

# Global Defaults
DEFAULT_TIMEZONE=Asia/Kolkata
DEFAULT_CURRENCY=USD
DRY_RUN_DEFAULT=false
```

---

## 5. Simple Step-by-Step Build Commands

### Step 1: Server Setup, Logging, Migrations & Swagger
```bash
cd server
python -m venv .venv
# Windows: .venv\Scripts\activate  |  Mac/Linux: source .venv/bin/activate
pip install fastapi uvicorn sqlalchemy alembic pydantic-settings python-dotenv pytest

# Initialize Database Migrations (Alembic)
alembic init migrations
# Update migrations/env.py to import your models & DATABASE_URL from .env
alembic revision --autogenerate -m "initial tables"
alembic upgrade head

# Run Server (Swagger API Docs automatically available at http://127.0.0.1:8000/docs)
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`
- **Logs:** All requests, errors, retries, and model switches are written to `server/logs/app.log` using Python's `RotatingFileHandler`.

### Step 2: Client Setup (with SCSS support)
```bash
cd client
npm install react@19 react-dom@19 react-router-dom @reduxjs/toolkit react-redux react-hook-form zod react-markdown dompurify
npm install -D typescript vite @vitejs/plugin-react sass vitest @testing-library/react @testing-library/user-event msw playwright eslint prettier

# Copy Lumi_Assets into client/src/assets/
# (icons/, illustrations/, brand/, tokens/tokens.css)

npm run dev
```

### Step 3: Global Feature & Dynamic Model Switching Checklist
- **Global Settings (`globalSlice.ts` + `/api/settings`):**
  - Theme (`Light` / `Dark` / `System`) swaps CSS tokens immediately.
  - Global `Dry Run` toggle shows the purple banner on every screen and changes `Done` → `Would do`.
  - Settings clearly display source (`env` / `file`) and badge (`Applies now` / `Needs restart`).
- **Model Switching (`models_mgmt` + `/api/models`):**
  - Table lists provider, model, input/output price per 1M tokens, context, role (`Default`, `Fallback 1`), and live status.
  - Changing the default model runs a quick test call first; if it fails, keep the previous default and show exactly what was checked.