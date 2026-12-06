# Contributing to Beacon

Thank you for your interest in Beacon. It connects to people's Azure DevOps projects and reads their work items, so
changes are reviewed with care. This page explains how to propose a change and what a change must meet before it is
merged.

## Ways to contribute

| You want to | Do this |
|---|---|
| Report a bug | Open a [bug report](../../issues/new?template=bug_report.yml). |
| Suggest a feature or improvement | Open a [proposal](../../issues/new?template=proposal.yml) and wait for a maintainer reply before writing code. |
| Report a vulnerability | **Do not open an issue.** Follow [SECURITY.md](SECURITY.md). |

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md) everywhere in this project.

## Before you write code

Open a proposal first, even for a small change, and wait until the maintainer agrees on the approach. Pull requests
that arrive without an agreed proposal may be closed. This keeps the review fair to you: nobody spends a weekend on
a change that does not fit.

## Branches and pull requests

- Branch from the default branch and keep one change per branch: `feat/…`, `fix/…`, `docs/…`, `refactor/…`,
  `test/…` or `chore/…`, followed by a short topic.
- Write conventional commit messages: `fix(metrics): count reopened tickets once`.
- Open the pull request against the default branch and fill in the template: what changed, any change in behaviour,
  and how you verified it. Link the proposal (`Closes #N`).

## Code standards

- **No server-side aggregation.** The server stores and serves tickets; **every displayed number comes from
  `frontend/src/lib/metrics.ts`** over the filtered set, in the browser. Do not move counting into the backend.
- **One bundle, two modes.** The live app and the offline HTML export are the same build, so they cannot drift.
  A change must behave the same in both.
- **Least privilege stays.** Beacon reads Azure DevOps with a Work Items (Read) token and never writes back. Keep it
  read-only.
- **Secrets stay put.** The Azure DevOps token and the Claude API key are masked in the UI and are never written into
  an export or a log. New secrets follow the same rule.
- **The sign-in gate holds.** Every API call except sign-in and the health check requires a valid token; keep the
  admin/user role split intact.

## Tests and checks

Every pull request must pass:

| Check | Where |
|---|---|
| Web app type-check and build | `npm run build` in `frontend/` (runs `tsc -b` then Vite) |
| Web app lint | `npm run lint` in `frontend/` |
| Backend starts and serves | the FastAPI app in `backend/` runs against the example config |

Add or update checks for the behaviour you change. Never commit failing code.

## Documentation

Update the documentation in the same pull request, once the change is verified:

- the `README.md` if what Beacon does or how it is set up changes;
- [`docs/handbook.md`](docs/handbook.md) for day-to-day usage;
- `Setup.md` if installation or the Azure DevOps connection changes.

## Security and data

- Never commit secrets, `.env` files, personal data, real work items or screenshots of real projects.
- Use a dedicated test Azure DevOps project, or the built-in demo data, for manual checks.
- Treat work items, comments and fields that Beacon reads as untrusted input.

## Dependencies and third-party code

- Prefer no new dependency; explain any you add and pin it.
- Do not copy code, prompts, images or fonts from elsewhere unless their licence allows it, and say where they came
  from. Third-party material keeps its own licence and notices.

## Review and approval

The maintainer reviews every pull request and merges only when the checks pass, the review is approved and the
documentation is updated. The maintainer may ask for changes, split a pull request, or decline one that does not fit.

## Intellectual property and licensing

- Only submit work you wrote yourself or have the right to submit. Do not submit anything that belongs to your
  employer or a client, or that you received under confidentiality.
- Beacon is all rights reserved ([LICENSE](LICENSE)). By submitting a contribution you agree that Mahmood Ahmad may
  use it in Beacon under those terms; it grants you no rights to the code.
- A merged contribution does not make you a maintainer and gives you no rights to the Beacon name or its artwork.
- For substantial contributions the maintainer may ask you to agree to written contribution terms before merging.
