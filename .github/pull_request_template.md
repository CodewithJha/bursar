## What and why

<!-- One purpose per pull request. Link the issue if there is one. -->

## Checklist (author ticks, reviewer re-checks)

- [ ] Scoped to one purpose; no unrelated edits
- [ ] Layer rules respected; no import crosses a boundary (docs/ARCHITECTURE.md)
- [ ] No hard-coded values: constants in `src/config`, tunables in env, copy in copy files, design values in tokens
- [ ] Inputs validated with zod at every boundary; no `any`
- [ ] Errors are `AppError` with a code; nothing swallowed; no document text or PII in logs
- [ ] Jira and Confluence calls: `asUser()`, bounded, paginated, capped, `truncated` surfaced
- [ ] Tests added or updated (bug fix has a regression test); `npm run check` is green
- [ ] Storage schema change? Migration added, version bumped, indexes minimal (they cannot be deleted)
- [ ] Manifest, scopes and env var table (docs/CONFIGURATION.md) updated if changed; scopes are minimal
- [ ] UI: follows docs/DESIGN.md (no patterns it lists to avoid), keyboard and reduced-motion checked, light and dark checked
- [ ] No secrets, tokens or real data; no new paid service or external egress
- [ ] Docs updated

## How I verified

<!-- Commands run, screenshots, what you tested on the development site. -->
