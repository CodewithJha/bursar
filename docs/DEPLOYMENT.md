# Deployment Guide

Verified against developer.atlassian.com on 2026-12-05 (environments, CI/CD tutorial, distribution, pricing, CLI reference). Commands marked **(verify)** were not run yet and must be confirmed in Phase 0.

## Environments

`forge create` makes three environments. Bursar uses them like this:

| Environment | Purpose | How you work in it | Notes |
|---|---|---|---|
| `development` (default; additional ones via `forge environments create`) | Daily development | `forge deploy`, `forge tunnel`, `forge logs` | Slower functions (cross-region storage calls). Title shows "(DEVELOPMENT)" |
| `staging` | Pre-release check on the demo site | `forge deploy -e staging`, `forge install --upgrade -e staging ...` | No `forge tunnel`; redeploy per change. Closest to production behaviour |
| `production` | What judges and users install | `forge deploy -e production` | No `forge tunnel` or `forge logs`; reproduce issues in staging or development. Scopes only display here |

Deployment time-to-live: from **2027-02-01**, development and staging deployments are deleted if not redeployed within their TTL; production has none. Judging runs from January 2027, so **production must be deployed and installed on the judging path before submission**. Do not rely on a staging or development install being alive in February.

Usage in all environments counts toward the free monthly allowance. Sandbox usage (first five per production site) is exempt.

## Prerequisites

- Node 24 (`.nvmrc`), `npm i -g @forge/cli@16` (pin the major), a Forge developer space.
- Scoped Atlassian API token from `https://id.atlassian.com/manage-profile/security/api-tokens`. Log in with `forge login`, or pipe the token: `forge login --read-token` (secrets are never passed as arguments).
- Demo site: `forge site provision` (active 90 days; one per developer; the CLI reuses an active one). If it expires, run it again.
- Check the Developer Console billing prompt before building (see [PRD risk](PRD.md#11-risks)). Stay inside the free allowance.

## First-time setup

```bash
forge register Bursar                       # done Dec 5, 2026: app.id 3f7f60be-2ff5-43aa-84bd-c1262c263249 in Developer Space "Bursar"
npm ci && npm ci --prefix frontend
npm run build:frontend                      # the resource path must exist before deploy
forge deploy                                # development
forge install --demo-site                   # or: forge install --site <site>.atlassian.net --product jira
forge storage entities indexes list -e development    # wait until all indexes are ACTIVE; install is blocked until then
```

Install the app on Jira first (it is the required Atlassian app). Connect Confluence from the install flow or Connected apps; `app.compatibility` is set before the first deploy and cannot be changed later.

## Configuration reference

All tunables are optional. Defaults live in `src/config/constants.ts`; the table mirrors them. Values are read once in `src/config/env.ts` and validated with zod; an invalid value stops the function with an error naming the variable.

| Variable | Default | Meaning |
|---|---|---|
| `BURSAR_LOG_LEVEL` | `info` | `debug`, `info`, `warn`, `error` |
| `BURSAR_AT_RISK_GAP` | `0.15` | Ratio by which elapsed time may exceed progress before At risk |
| `BURSAR_REPORT_LEAD_DAYS` | `14` | Days before a report due date when a positive gap flags risk |
| `BURSAR_JIRA_PAGE_SIZE` | `100` | `maxResults` for JQL search requests |
| `BURSAR_JIRA_MAX_PAGES` | `5` | Page cap per status call; sets `truncated` when hit |
| `BURSAR_JIRA_STORY_POINTS_FIELD` | `customfield_10016` | Jira field id that holds story points (differs per site) |
| `BURSAR_PROGRESS_BY_POINTS` | `false` | Progress counts issues by default; `true` weights by story points (falls back to counting when any issue lacks points) |
| `BURSAR_MAX_LETTER_CHARS` | `60000` | Max award-letter text returned to the agent |
| `BURSAR_TWG_MAX_PAGES` | `2` | Teamwork Graph pages (25 items each) fetched per query; hitting it marks related context incomplete |
| `BURSAR_FEATURE_TWG` | `true` | Enable Teamwork Graph reads |
| `BURSAR_FEATURE_SCHEDULER` | `false` | Enable the stretch scheduled health check |
| `BURSAR_FEATURE_DEMO_SEED` | `false` | Enable the `seedDemoData` admin resolver (fictional data). Keep off in production after recording |

Setting values (per environment; they apply after the next deploy to that environment):

```bash
forge variables set BURSAR_LOG_LEVEL debug                       # development
forge variables set --environment staging BURSAR_LOG_LEVEL info
forge variables set --environment production BURSAR_LOG_LEVEL warn
forge variables list --environment production
# secrets (none are needed today): forge variables set --encrypt --read-secret-value NAME < value-on-stdin
```

With `forge tunnel`, prefix the shell variable: `export FORGE_USER_VAR_BURSAR_LOG_LEVEL=debug`. Encrypted values reach the app as clear text, so never print them. Environment variables are not available to the frontend.

## Promotion flow

```text
feature branch -> PR (CI: format, lint, typecheck, test, build, forge lint)
  -> merge to main
  -> deploy to staging (manual or CI) -> smoke test on the demo site
  -> tag vX.Y.Z -> deploy to production (manual approval) -> smoke test again
```

Commands:

```bash
npm run check                                   # must pass first (includes forge lint; needs login)
forge deploy -e staging --non-interactive
forge install --upgrade --site <site>.atlassian.net --product jira --environment staging --non-interactive
# smoke test (checklist below), then:
git tag -a v0.1.0 -m "v0.1.0" && git push origin v0.1.0
forge deploy -e production --non-interactive
```

Notes:

- `forge install --upgrade` updates an existing installation. A deploy that adds scopes or egress is a major version and needs site-admin approval; until approved the app keeps its old permissions. Avoid scope changes late in the schedule.
- Entities, attributes and already-deployed indexes cannot be deleted after a staging or production deploy. Review `app.storage` in every PR. Index builds take at least 5 minutes on a small dataset and block installs until `ACTIVE`.
- Non-interactive mode (`--non-interactive`, `FORGE_NON_INTERACTIVE`) makes commands fail with a `MISSING_INPUT` error instead of waiting for a prompt. It switches on automatically when a known coding agent runs the CLI. Pass `--force` where a command asks to confirm.
- Rollback: Forge has no one-command rollback. Check out the previous tag, `npm ci`, `npm run check`, `forge deploy -e production`. Data is not rolled back, so migrations must be backward compatible for one release.

## Smoke test (staging and production)

1. Open the Bursar global page: empty state renders, no console errors.
2. Create a grant by form, add a deliverable, link a Jira issue: progress and health render.
3. Open Rovo chat, pick Bursar Advisor, extract the sample award letter page, confirm: a draft appears.
4. Build and publish a report: Confluence page exists, every claim has a link, Gaps section present.
5. From an MCP client (if enabled), call `list-grants`.
6. Check `forge logs -e <env>` in development or staging for errors (not available in production).

## CI/CD with GitHub Actions

`forge lint` needs Atlassian credentials (without them it fails with `Not logged in. Run forge login, or set the FORGE_EMAIL and FORGE_API_TOKEN environment variables`), and in non-interactive shells it also needs `forge settings set usage-analytics <true|false>`. CI's blocking `forge lint` step reads the `FORGE_EMAIL` and `FORGE_API_TOKEN` secrets below and sets `FORGE_DISABLE_ANALYTICS=1`. `npm run check` includes `forge lint`, so locally you need `forge login` or the same variables.

CI (`.github/workflows/ci.yml`) runs on every push and pull request: install, format check, lint, typecheck, tests, frontend build, `forge lint`. Steps are guarded so the workflow is green before code exists. Action versions verified 2026-12-05: `actions/checkout@v7`, `actions/setup-node@v7`.

Continuous delivery uses the variables the Forge CLI reads automatically (from the Atlassian CI/CD tutorial):

| GitHub secret | Value |
|---|---|
| `FORGE_EMAIL` | Atlassian account email of the app owner |
| `FORGE_API_TOKEN` | Scoped API token (mark as secret; rotate if leaked) |

The deploy workflow (`.github/workflows/deploy.yml`) runs only on `workflow_dispatch`; add a `push` trigger deliberately once staging is verified. It uses two GitHub Environments: `staging` and `production` (required reviewer, i.e. you), plus the repository variable `FORGE_SITE`. Reference (keep `FORGE_*` out of logs):

```yaml
name: Deploy
on:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  staging:
    runs-on: ubuntu-latest
    environment: staging
    env:
      FORGE_EMAIL: ${{ secrets.FORGE_EMAIL }}
      FORGE_API_TOKEN: ${{ secrets.FORGE_API_TOKEN }}
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc
          cache: npm
          cache-dependency-path: |
            package-lock.json
            frontend/package-lock.json
      - run: npm ci && npm ci --prefix frontend
      - run: npm run check
      - run: npm i -g @forge/cli@16
      - run: forge settings set usage-analytics true
      - run: forge deploy -e staging --non-interactive
      - run: forge install --upgrade --site "$FORGE_SITE" --product jira -e staging --non-interactive
        env:
          FORGE_SITE: ${{ vars.FORGE_SITE }}
  production:
    needs: staging
    runs-on: ubuntu-latest
    environment: production
    env:
      FORGE_EMAIL: ${{ secrets.FORGE_EMAIL }}
      FORGE_API_TOKEN: ${{ secrets.FORGE_API_TOKEN }}
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc
          cache: npm
          cache-dependency-path: |
            package-lock.json
            frontend/package-lock.json
      - run: npm ci && npm ci --prefix frontend
      - run: npm run build:frontend
      - run: npm i -g @forge/cli@16
      - run: forge settings set usage-analytics true
      - run: forge deploy -e production --non-interactive
```

Set `FORGE_SITE` as a repository variable (a site hostname is not a secret). Pin the Forge CLI major in CI so a new major cannot break the pipeline.

## Sharing for judges (install link)

Verified on the Distribute page (read 2026-12-05):

1. Deploy to **production** (`forge deploy -e production`).
2. Developer Console, choose Bursar, Distribution, Edit, set **Sharing** (not "within organization", which only admits the owner's organisation), pick Jira and Confluence, save.
3. Copy the installation link. Judges must be **admins** of the site where they install. Install on Jira first, then connect Confluence.
4. Test the link on a **second, clean site** (new demo site or another developer site) before submitting. Paste the link and the judge instructions from [SUBMISSION.md](SUBMISSION.md).
5. Apps with a licence in the manifest, or already submitted to Marketplace, cannot be shared by link. Bursar does neither.
6. To block a leaked link: "Generate new link" (this disables the old one and cannot be undone).
7. To enable external MCP use on a site, a site admin goes to Atlassian Administration, Apps, Sites, the site, Connected apps, selects Bursar and turns on its tools.

## Operations

- Usage and costs: Developer Console dashboard. Alert if any metric passes 60% of its free allowance.
- Logs: structured JSON; `forge logs -e development` (not available in production).
- Upgrades: keep `@forge/*` packages current monthly (`npm view` first), CLI versions are supported for 6 months after release.
- Backups: storage is on Atlassian. Provide an export resolver (stretch) that returns grants and obligations as JSON.
- Incident response: reproduce in staging, fix, redeploy; production changes go through the same gates.
