# Deploying Beacon

Beacon is one FastAPI service that serves the API and the prebuilt React bundle
(`frontend/dist`, committed), plus a Postgres database (see [Database](handbook.md#database-postgres) in the handbook).

## Public demo on Render

`render.yaml` deploys the demo only: a free static site built with `VITE_DEMO=only`. Visitors get
a landing page and a sample-data demo with a guided tour. It has no backend, no database, and
no secrets.

1. In the [Render dashboard](https://dashboard.render.com), choose **New → Blueprint**, connect
   this repository, and apply `render.yaml`.
2. Deploy. The site rebuilds on every push to the connected branch.

## Build options

| `VITE_DEMO` | What the sign-in page offers |
|---|---|
| `off` (default) | Sign in only, for a team's own deployment |
| `on` | Sign in, plus "Explore the demo" |
| `only` | The demo only; no backend needed |

## Running Beacon for a team

Deploy the API on any host that runs a Python web app, with these settings:

- Build: `pip install -r requirements.txt`
- Start: `gunicorn app.main:app -k uvicorn.workers.UvicornWorker --chdir backend --workers 1 --bind 0.0.0.0:$PORT`
- Health check: `/api/health`
- Environment: `BEACON_DATABASE_URL`, `BEACON_JWT_SECRET`, `BEACON_ADMIN_USER`,
  `BEACON_ADMIN_PASSWORD`, and optionally `ADOACCESS_PAT` and `CLAUDE_API_KEY`.

Sign in as the admin, open Settings, and connect your Azure DevOps board.
