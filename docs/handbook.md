# Beacon handbook

How to run, configure, export, deploy and secure Beacon. For what Beacon is and how it works, see the
[README](../README.md).

A performance dashboard and report generator for a support board in **Azure DevOps** (any
project and area path you configure). Beacon pulls the whole board once, then lets you
filter by member, timeframe, type, and state — and **every number recomputes from the filtered
set**, so the Type toggle, timeframe, and member selection all actually change the data. When
you're happy with a view, download it as a single self-contained HTML file that opens offline
with the filters still working.

## Running it

**Double-click `Start Beacon.cmd`.** On first run it builds a Python environment and installs
dependencies (one time, ~1 minute), then starts the server and opens
<http://localhost:4317> in your browser. To stop it, close the console window.

There is no command line to learn — refresh, filter, and download are all buttons.

### Requirements

- **Python 3.11+** on your PATH (for the backend service).
- A modern browser.
- Node.js is **only** needed if you change the frontend and want to rebuild it — the built UI
  is shipped in `frontend/dist/`, so end users never touch Node.

## First use

1. Click **⚙ Settings**.
2. Under **Azure DevOps connection**, confirm the organization, project, and area path. Paste a
   **Personal Access Token** (Work Items → Read) if one isn't already picked up from the
   `ADOACCESS_PAT` environment variable. The token is stored locally in `data/settings.json`
   and masked in the UI.
3. Click **Test** to confirm the connection, then **Refresh from ADO** to pull the board.
4. Close Settings. The dashboard populates.

Everything else in Settings — the support roster, which work-item types count as Defect vs
Support, how each workflow state maps to Open/Closed, and the feature-area rules — is editable
and persisted.

## What you can answer

- **How many tickets are open / closed** right now, for any slice.
- **Average and median time to close**, and **average age of open tickets** (median sits beside
  mean because a few very old items skew the average).
- **Created vs closed over time**, with a net-backlog line.
- **Who created / closed / currently owns** tickets (the member table; role selector in the
  filter bar).
- **Feature-area breakdown**, including an explicit Unclassified row so coverage gaps stay
  visible.
- **AI impact analysis** (optional) — executive summary, themes, risks & wins. Two ways to
  power it, chosen in Settings:
  - **API key** — paste a Claude API key.
  - **Local Claude CLI** — no key needed; Beacon shells out to the `claude` CLI already
    installed and signed in on this machine.

  Pick a model (each option shows its max output; models that offer more than one context
  window, like Sonnet's 200K / 1M, add a selector). In **Local Claude CLI** mode a **Reasoning
  effort** control (Low / Medium / High / xHigh / Max) is passed straight to the CLI's
  `--effort` flag. With no provider configured it still falls back to a deterministic summary,
  so the section never blocks the dashboard.

Each card has a **Show WIQL** button that emits the exact Azure DevOps query behind its
numbers. See [`QUERIES.md`](QUERIES.md) for the five common "how do I run this"
questions and their queries.

## Exporting

Click **⭳ Download HTML**. The current snapshot and your current filters are embedded into one
HTML file. Open it later with no server running — it boots read-only, and the Type / timeframe /
member / state filters still recompute every number offline. Secrets (PAT, API key) are never
included in the export.

## Architecture

```
Refresh → POST /api/refresh → ado.py (WIQL → workitemsbatch) → normalize.py
        → data/snapshot.json → GET /api/snapshot → React app
        → all filtering & aggregation client-side in lib/metrics.ts
```

Server-side aggregation is deliberately avoided: the earlier report's central bug was
pre-aggregating on the server, so its Type toggle changed nothing. In Beacon every displayed
number derives from `metrics.ts` over the currently filtered array — that single rule is what
makes the filters real.

- **Backend** — Python · FastAPI · httpx · pydantic (+ anthropic for the optional AI layer).
- **Frontend** — Vite · React · TypeScript · Tailwind · Recharts, bundled to one file by
  `vite-plugin-singlefile`. The same bundle serves the live dashboard and the export.

### Developing the frontend

```bash
cd frontend
npm install
npm run dev      # Vite dev server on :5173, proxies /api to :4317
npm run build    # rebuilds frontend/dist/ (commit the result)
```

## Data & secrets

Everything runtime lives under `data/` (git-ignored): `settings.json`, `snapshot.json`,
`ai-cache.json`. The location is overridable with `BEACON_DATA_DIR`. The PAT can also come from
the `ADOACCESS_PAT` environment variable. Neither the PAT nor the Claude API key is ever written
into an exported report.

## Deploying

Hosting setup is in [DEPLOY.md](DEPLOY.md). Any host that runs a Python web app
plus Postgres works.

### Database (Postgres)

By default Beacon stores everything in JSON files under `data/` — great for local use, but a
hosted platform's filesystem is ephemeral, so a deployment points at Postgres instead:

- Set **`BEACON_DATABASE_URL`** to a standard connection string, e.g.
  `postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require`.
- Any Postgres works (your host's managed Postgres, or a provider like **Neon**); version **16** is
  what's tested.
- Beacon creates its own table (`app_state`) on first boot and seeds settings + the bootstrap
  admin automatically — no migration or SQL to run. (Requires `psycopg`, already in
  `requirements.txt`.)
- With no `BEACON_DATABASE_URL`, the file store is used — nothing changes for local dev.
- **Local Postgres (to match hosted):** run `docker compose -f docker-compose.dev.yml up -d`, then
  copy `backend/.env.example` to `backend/.env`. That gives each dev their own `beacon` database
  on port 5434. If the backend hangs at startup with "password authentication failed", the URL
  is pointing at some other Postgres on that port: check the port with `docker ps`.

Note: documents are read-modify-write JSON blobs, which is safe for Beacon's low write volume
(a handful of users); it's durability + shared state you're getting, not high-concurrency OLTP.

### Authentication & roles

Beacon has a built-in login (JWT). Every API call requires a valid token, and the UI shows a
sign-in screen until you log in. Tokens are signed with `BEACON_JWT_SECRET` (set it in prod so
tokens stay valid across restarts/instances; locally a random secret is generated and persisted
to `data/.jwt-secret`). Passwords are PBKDF2-hashed in `data/users.json` — no plaintext, no
external dependency. *(This is a stopgap; Microsoft Entra token validation can replace the token
layer later without changing callers.)*

**First admin:** on first boot with no users, Beacon creates an admin from `BEACON_ADMIN_USER` /
`BEACON_ADMIN_PASSWORD`. If no password is set, it generates one and writes it to
`data/initial-admin-password.txt` (and the server log) — log in and change it.

**Two roles:**
- **admin** — sets the Claude API key, sees the **Usage logs** tab, and manages users (**Users**
  tab: add/remove users, set roles, reset passwords). The last admin can't be deleted.
- **user** — everything else: dashboards, filters, all other settings, export. The API-key field
  shows "managed by an admin" and the backend rejects key changes from non-admins.

The Claude key is best set via `CLAUDE_API_KEY` (env) so it never appears in the UI at all.

