<p align="center">
  <img src="assets/readme/hero.svg" alt="Beacon: board analytics that follow your filters. Five filter chips (Timeframe, Type, Member, State, Product) above a dashboard of tiles, a trend line and bars" width="100%">
</p>

<p align="center">
  <a href="https://beacon-demo-2f8e.onrender.com"><img alt="Live demo: open Beacon with sample data and a guided tour" src="https://img.shields.io/badge/%E2%96%B6%20Live%20demo-sample%20data%20%C2%B7%20guided%20tour-f1b14f?style=for-the-badge"></a>
</p>

<p align="center">
  <img alt="Python 3.11+" src="https://img.shields.io/badge/Python-3.11%2B-4c9be8?style=for-the-badge">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-backend-5db9a4?style=for-the-badge">
  <img alt="React 18" src="https://img.shields.io/badge/React-18-c58af9?style=for-the-badge">
  <img alt="Azure DevOps" src="https://img.shields.io/badge/Azure%20DevOps-integrated-f1b14f?style=for-the-badge">
</p>

<p align="center">
  <a href="#how-it-works"><img alt="Metrics computed in the browser" src="https://img.shields.io/badge/metrics-computed%20in%20the%20browser-4c9be8"></a>
  <a href="#what-it-does"><img alt="Offline HTML export" src="https://img.shields.io/badge/export-offline%20HTML-f2876b"></a>
  <a href="#what-it-does"><img alt="AI optional, Claude" src="https://img.shields.io/badge/AI-optional%20(Claude)-c58af9"></a>
  <a href="#security-and-data"><img alt="Secrets never exported" src="https://img.shields.io/badge/secrets-never%20exported-5db9a4"></a>
</p>

<p align="center">
  <a href="https://beacon-demo-2f8e.onrender.com"><b>Live demo</b></a> ·
  <a href="#why-beacon"><b>Why</b></a> ·
  <a href="#what-it-does"><b>Features</b></a> ·
  <a href="#how-it-works"><b>How it works</b></a> ·
  <a href="#architecture"><b>Architecture</b></a> ·
  <a href="#security-and-data"><b>Security</b></a> ·
  <a href="#maturity-and-roadmap"><b>Roadmap</b></a> ·
  <a href="#get-started"><b>Get started</b></a>
</p>

**Beacon** is a board analytics dashboard for teams that track issues in Azure DevOps. Operations, support and
product owners use it to see how a board is really doing, by platform module, by the integrations and partner
systems tickets depend on, and by the people who handle them. Beacon pulls the board once; after that **every
number recomputes from whatever you filter**, and any view can be saved as one HTML file that still works offline.


## Watch

**Beacon in action** — a board dashboard where every number follows your filters, with the WIQL query behind each card.

<a href="https://shironigun.github.io/case-studies/beacon"><img src="https://shironigun.github.io/videos/beacon-promo-poster.jpg" alt="Watch the Beacon walkthrough" width="640"></a>

[▶ Play the walkthrough on the case study](https://shironigun.github.io/case-studies/beacon)

## Why Beacon

<p align="center">
  <img src="assets/readme/problem.svg" alt="Before: spreadsheets by hand, filters that change nothing, numbers no one can trace, meetings spent building. With Beacon: a live board dashboard, every number refilters, WIQL behind every card, meetings spent deciding" width="100%">
</p>

Board reporting usually means exporting to a spreadsheet and rebuilding the same charts each week. The report Beacon
replaced had a quieter problem: it aggregated on the server, so its Type toggle changed nothing. Beacon keeps the raw
tickets and derives every figure from the filtered set in your browser, so a filter always changes the data. Each
card can show the exact WIQL query behind its numbers, so anyone can check a figure in Azure DevOps.

## What it does

<table>
  <tr>
    <td width="50%"><img src="assets/readme/cards/filters.svg" alt="Filters: every number follows them. Timeframe, Type, Member, State, Product" width="100%"><br><sub>Timeframe, type, member and role, state and product; the whole page recomputes on each change.</sub></td>
    <td width="50%"><img src="assets/readme/cards/summary.svg" alt="Summary: open, closed and time to close. Headline, Trend, Members, Areas, Products" width="100%"><br><sub>Open and closed counts, mean and median time to close, created versus closed over time.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/readme/cards/detail.svg" alt="Ticket detail: every ticket, searchable. Search, Filter, Open in ADO" width="100%"><br><sub>Every ticket behind the numbers, with a link straight to the work item.</sub></td>
    <td width="50%"><img src="assets/readme/cards/ai.svg" alt="AI Impact: themes, risks and wins. Filtered tickets go to Claude, which returns themes, risks and wins" width="100%"><br><sub>An executive summary of the filtered tickets, run only when you ask and reused for the same tickets and model.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/readme/cards/export.svg" alt="Offline export: one HTML file, filters included. Your view becomes one file that works offline and holds no secrets" width="100%"><br><sub>The snapshot and your filters in one file; it opens without a server and leaves out every secret.</sub></td>
    <td width="50%"><img src="assets/readme/cards/setup.svg" alt="Setup and roles: configured in the app, not in code. Connect, Roster, States, Areas, Roles" width="100%"><br><sub>Connection, roster, type and state mapping, feature areas and products are all edited in Settings.</sub></td>
  </tr>
</table>

| Page | What you get |
|---|---|
| **Summary** | Headline tiles, the trend chart, the member table, feature-area bars (with an Unclassified row so gaps stay visible) and the per-product breakdown |
| **Detail** | The filtered tickets as a searchable table |
| **AI Impact** | Executive summary, themes, risks and wins. With no AI provider set up, a deterministic summary takes its place |
| **Settings** | Azure DevOps connection, support roster, work types and states, feature areas, products, AI provider |
| **Users** *(admins)* | Add and remove users, set roles, reset passwords |
| **Usage logs** *(admins)* | Each AI run, with tokens and an estimated cost when it went through the API |

## How it works

<p align="center">
  <img src="assets/readme/flow.svg" alt="Once, on the server: Azure DevOps, Refresh, Normalise, Snapshot. Every click, in your browser: Filter, Compute, Dashboard" width="100%">
</p>

- **One pull.** Refresh runs a WIQL query, fetches the work items in batches, normalises them and saves a snapshot.
  It runs in the background with a progress bar and reports what changed.
- **Numbers in the browser.** Every displayed figure comes from `frontend/src/lib/metrics.ts` over the filtered
  tickets. Nothing is pre-aggregated, which is the rule that keeps the filters honest.
- **Traceable.** **Show WIQL** on a card gives the Azure DevOps query behind it;
  [docs/QUERIES.md](docs/QUERIES.md) answers the common "how do I run this" questions.
- **Fresh or flagged.** The freshness marker turns red when the snapshot is more than a day old.
- **AI on demand.** AI Impact runs only when you click it. Results are cached by the set of ticket ids and the model
  settings, so reopening the same view reuses the answer.

## Architecture

<p align="center">
  <img src="assets/readme/architecture.svg" alt="Beacon, FastAPI on Python 3.11+, at the centre. The web app (React 18 in one file) calls it over /api with a JWT. Around it: storage (JSON or PostgreSQL 16), Azure DevOps (WIQL and batch), Claude (API key or CLI) and the offline report (one HTML file)" width="100%">
</p>

| Part | What it does |
|---|---|
| `backend/app/main.py` | FastAPI app: 18 API routes, and it serves the built web app |
| `ado.py` · `normalize.py` | Azure DevOps client (WIQL, then batched work-item reads) and the mapping to Beacon's ticket model |
| `store.py` · `db.py` | Settings, snapshot and AI cache in JSON files under `data/`, or in PostgreSQL when `BEACON_DATABASE_URL` is set |
| `auth.py` | Sign-in with JWTs, PBKDF2 password hashes, admin and user roles |
| `ai.py` · `prompts.py` | AI Impact through the Claude API or the local Claude CLI, with a deterministic fallback |
| `export.py` | Builds the single offline HTML file |
| `frontend/` | React 18, TypeScript, Tailwind, MUI icons and Recharts, bundled into one file by `vite-plugin-singlefile`. The same bundle serves the live dashboard and the export |

**Key decisions**

- **No server-side aggregation.** The server stores and serves tickets; only the browser computes numbers.
- **One bundle for both modes.** The live app and the offline report are the same build, so they cannot drift apart.
- **Storage that scales down.** JSON files for one person on a laptop, PostgreSQL 16 for a hosted team, chosen by
  one environment variable. Beacon creates its own table on first start.
- **AI is optional.** The dashboard never waits on a model, and every AI run appears in the usage log.

## Security and data

- **Sign-in on every call.** Every API call except sign-in and the health check needs a valid token. Set `BEACON_JWT_SECRET` in production; locally a
  random secret is generated and kept in `data/`.
- **Two roles.** Admins manage users, see usage logs and set the Claude API key; users get everything else. The last
  admin cannot be deleted.
- **Least privilege for Azure DevOps.** The personal access token needs Work Items (Read) only. Beacon warns a week
  before it expires, and it can come from `ADOACCESS_PAT` instead of the UI.
- **Secrets stay put.** The token and the Claude key are masked in the UI and never written into an export. The
  Claude key can come from `CLAUDE_API_KEY` so it never appears in the UI at all.
- **Local data stays local.** Runtime files live in `data/`, which is git-ignored.

## Maturity and roadmap

| Stage | Capabilities |
|---|---|
| **Implemented** | Live dashboard with Summary, Detail and AI Impact; filters that recompute everything; Show WIQL; offline HTML export; feature areas and products; background refresh with change summary; JSON or PostgreSQL storage; sign-in with admin and user roles; usage logs; sample-data demo with a guided tour |
| **Noted in the docs as a next step** | Microsoft Entra sign-in in place of the built-in token layer |
| **Gaps** | No automated tests and no CI yet |

## Get started

**Try the live demo.** Open **<https://beacon-demo-2f8e.onrender.com>**: sample data and a guided tour, nothing to
install and no sign-in. It is the same app built with `VITE_DEMO=only`, which `render.yaml` deploys as a free static
site with no backend and no secrets. To run the demo yourself, build the web app with `VITE_DEMO=only` (or `on` to
offer it beside sign-in), or open the app with `?demo`.

**Run it for your team (Windows).** With Python 3.11 to 3.13 installed, double-click `Start Beacon.cmd`. The first
run installs what it needs, then opens <http://localhost:4317>. Sign in, open **Settings**, paste a token, click
**Test**, then **Refresh from ADO**.

**Host it.** [docs/DEPLOY.md](docs/DEPLOY.md) covers the build and start commands, the environment variables and the
PostgreSQL setup.

More detail: the [handbook](docs/handbook.md) (running, first use, exporting, data, deployment, roles),
[Setup.md](Setup.md) (a new machine, end to end) and [docs/QUERIES.md](docs/QUERIES.md).

## License

© 2026 Mahmood Ahmad. All rights reserved: no licence is granted ([LICENSE](LICENSE)). Third-party packages keep their own licences;
the README icons are Material Icons (Apache-2.0) via `@mui/icons-material` (MIT).

## More from Mahmood

<table>
  <tr>
    <td width="50%"><a href="https://github.com/shironigun/Redline"><img src="https://raw.githubusercontent.com/shironigun/shironigun/main/assets/nav/redline.svg" alt="Redline: user story to reviewed tests and bugs" width="100%"></a></td>
    <td width="50%"><a href="https://github.com/shironigun/marketplace"><img src="https://raw.githubusercontent.com/shironigun/shironigun/main/assets/nav/marketplace.svg" alt="Claude Code marketplace: 11 plugins, 41 skills, human-gated" width="100%"></a></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://shironigun.github.io/case-studies/ai-evaluation"><img src="https://raw.githubusercontent.com/shironigun/shironigun/main/assets/nav/evals.svg" alt="Skills Evals Lab: releasing AI features you can trust" width="100%"></a></td>
    <td width="50%"><a href="https://shironigun.github.io"><img src="https://raw.githubusercontent.com/shironigun/shironigun/main/assets/nav/portfolio.svg" alt="Portfolio: case studies and the thinking behind them" width="100%"></a></td>
  </tr>
</table>

---

<p align="center"><sub>Built and maintained by <a href="https://github.com/shironigun">shironigun</a> · Beacon, part of the same portfolio as <a href="https://github.com/shironigun/Redline">Redline</a> and the <a href="https://github.com/shironigun/marketplace">shironigun marketplace</a></sub></p>
