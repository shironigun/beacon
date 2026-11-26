# Beacon — Setup Guide (End to End)

Complete steps to set Beacon up on a new computer, from building the frontend through
running the backend. Most people only need the **Quick start** below. The **Full build
from source** section is for developers who changed the frontend and need to rebuild it.

---

## Quick start (end users)

End users do **not** need Node.js — the built UI already ships in `frontend/dist/`.

### 1. Install Python

- Install **Python 3.11–3.13** from <https://python.org>, checking
  **"Add Python to PATH"** during setup.
- Avoid the very newest release (e.g. a `.0` that just shipped); some dependencies may
  not have prebuilt binaries for it yet and will try to compile from source, which fails
  without the Visual C++ build tools. 3.12 or 3.13 is safe.
- Verify: open a terminal and run `py -3 --version`.

### 2. Run

- Copy the whole `Beacon` folder to the machine (or clone the repo).
- Double-click **`Start Beacon.cmd`**.

First run creates `backend\.venv`, installs backend dependencies from
`backend\requirements.txt`, starts the server, and opens <http://localhost:4317>.
Close the console window to stop it.

### 3. Configure Azure DevOps

1. Click **⚙ Settings**.
2. Enter the organization, project, and area path.
3. Paste a **Personal Access Token** (Work Items → Read), or set the `ADOACCESS_PAT`
   environment variable before launching. Stored locally in `data/settings.json`.
4. Click **Test**, then **Refresh from ADO**.
5. Close Settings — the dashboard populates.

### 4. Optional: AI analysis

In Settings choose **API key** (paste a Claude API key) or **Local Claude CLI**
(requires the `claude` CLI installed and signed in). With neither, Beacon falls back to
a deterministic summary.

---

## Full build from source (developers)

Do this only if you changed anything under `frontend/src/`. The backend serves whatever
is in `frontend/dist/`, so the frontend must be built before the double-click launcher
will show your changes.

### Prerequisites

- **Python 3.11–3.13** (see above).
- **Node.js 18+** and npm — <https://nodejs.org>. Verify with `node --version` and
  `npm --version`.

### 1. Build the frontend

```powershell
cd frontend
npm install          # install JS dependencies (one time, or after package.json changes)
npm run build        # tsc type-check + vite build → outputs frontend/dist/
```

`npm run build` runs `tsc -b && vite build`. Thanks to `vite-plugin-singlefile`, the
output is a single self-contained `frontend/dist/index.html` with all JS/CSS inlined.

For live frontend development with hot reload instead of a full build:

```powershell
npm run dev          # dev server on http://localhost:5173, proxies /api to :4317
```

(Run the backend at the same time — see below — so the proxied API calls resolve.)

### 2. Set up the backend

```powershell
cd ..\backend
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### 3. Run the backend

```powershell
# from the backend folder, with .venv activated
python -m uvicorn app.main:app --host 127.0.0.1 --port 4317
```

Then open <http://localhost:4317>. When `frontend/dist/` exists, the backend serves the
built UI at `/`; otherwise only the `/api` endpoints respond (use `npm run dev` for the UI
in that case).

> The `Start Beacon.cmd` launcher automates steps 2 and 3 for end users. Once the frontend
> is built into `frontend/dist/`, double-clicking the launcher is enough.

---

## Troubleshooting

**"could not create the Python environment"**
Python isn't installed or isn't on your PATH. Reinstall Python with the
**"Add Python to PATH"** option checked, then run `Start Beacon.cmd` again.

**Dependency install tries to compile and fails with `link.exe not found`**
The installed Python is too new for the prebuilt dependency wheels, so pip is
compiling from source (which needs the Visual C++ build tools). Fix it by:

1. Installing **Python 3.12 or 3.13** from <https://python.org> (with PATH checked).
2. Deleting the half-built environment folder `backend\.venv`.
3. Running `Start Beacon.cmd` again.

**`npm run build` fails on TypeScript errors**
The build type-checks first (`tsc -b`). Fix the reported errors, or run `npm run dev` to
iterate; the dev server is more forgiving.

**Dashboard is blank / only API works**
`frontend/dist/` is missing. Run `npm run build` in `frontend/`, then reload.

**Port already in use**
Beacon serves on port `4317` (frontend dev server on `5173`). Close the conflicting
process, or edit the `PORT` value in `Start Beacon.cmd`.
