<!-- Title: conventional commit, e.g. fix(metrics): count reopened tickets once -->

## What changed

<!-- What and why. Link the agreed proposal: Closes #N -->

## Behaviour change

<!-- Anything a user would notice: new numbers or filters, new settings, new Azure DevOps reads or scopes, a change to the export. Or "None". -->

## Verification

- [ ] `npm run lint` and `npm run build` pass in `frontend/`
- [ ] The backend starts and serves against the example config
- [ ] Numbers still match between the live app and the offline export
- [ ] `README.md`, `docs/handbook.md` and `Setup.md` are updated where needed

## Safety

- [ ] No secrets, real work items, customer data or internal URLs
- [ ] Beacon still reads Azure DevOps only (Work Items Read), and secrets are never written to an export or log
