# Deployment

Bursar runs entirely on Atlassian Forge. Use `npx forge` so the pinned CLI is used.

## Environments

| Environment | Purpose | Commands | Notes |
|---|---|---|---|
| `development` | Daily work | `forge deploy`, `forge tunnel`, `forge logs` | Default environment; the title shows "(DEVELOPMENT)" |
| `staging` | Pre-release check on a real site | `forge deploy -e staging`, `forge install --upgrade -e staging` | No tunnel; closest to production behaviour |
| `production` | What customers install | `forge deploy -e production` | No tunnel or logs; reproduce issues in staging. Scopes are only shown here |

Development and staging deployments expire if they are not redeployed (from 2027-02-01); production has no expiry. Usage in every environment counts toward the free monthly allowance.

## Prerequisites

- Node.js 24 (`.nvmrc`) and a Forge developer space.
- A scoped Atlassian API token from `https://id.atlassian.com/manage-profile/security/api-tokens`. Run `npx forge login`, or set `FORGE_EMAIL` and `FORGE_API_TOKEN`. Never pass the token as a command argument.

## First-time setup

```bash
npx forge register Bursar
npm ci && npm ci --prefix frontend
npm run build:frontend                              # the resource path must exist before deploy
npx forge deploy
npx forge install --site <site>.atlassian.net --product jira
npx forge install --site <site>.atlassian.net --product confluence
npx forge storage entities indexes list -e development   # install waits until every index is ACTIVE
```

Install on Jira first, then Confluence. `app.compatibility` (Jira required, Confluence optional) is set before the first deploy and cannot change afterwards. See [CONFIGURATION.md](CONFIGURATION.md) for environment variables.

## Release flow

```mermaid
flowchart LR
  A[Pull request] -->|CI: format, lint, types, tests, build, forge lint| B[main]
  B --> C[Deploy workflow: staging]
  C -->|smoke test| D[Tag vX.Y.Z]
  D --> E[Deploy workflow: production]
  E -->|smoke test| F[Install link]
```

```bash
npm run check                                       # must pass first
npx forge deploy -e staging --non-interactive
npx forge install --upgrade --site <site>.atlassian.net --product jira -e staging --non-interactive
git tag -a vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z
npx forge deploy -e production --non-interactive
```

- `forge install --upgrade` updates an existing installation. A deploy that adds scopes or egress is a major version and needs site-admin approval; until then the app keeps its old permissions.
- Entities, attributes and already-deployed indexes cannot be deleted after a staging or production deploy. Review `app.storage` in every pull request. Index builds block installs until they are `ACTIVE`.
- `--non-interactive` makes commands fail with `MISSING_INPUT` instead of prompting. Pass `--force` where a command asks to confirm.
- Rollback: Forge has no one-command rollback. Check out the previous tag, run `npm ci` and `npm run check`, then deploy. Data is not rolled back, so migrations must stay backward compatible for one release.

## Smoke test

1. Open the Bursar global page: the empty state renders and the console is clean.
2. Create a grant, add a deliverable and link a Jira issue: progress and health render.
3. In Rovo chat, pick Bursar Advisor and read an award letter page: a draft appears after confirmation.
4. Build and publish a report: the Confluence page exists, every claim links to an issue, and a Gaps section is present.
5. From an MCP client (if enabled), call `list-grants`.
6. Check `forge logs -e <env>` in development or staging for errors.

## CI/CD

`.github/workflows/ci.yml` runs on every push to `main` and every pull request: install, format check, lint, typecheck, tests with coverage, frontend build and `forge lint`. `forge lint` needs credentials, supplied by repository secrets.

`.github/workflows/deploy.yml` is manual (`workflow_dispatch`) and promotes staging, then production. It uses two GitHub Environments, `staging` and `production`, and these settings:

| Name | Kind | Value |
|---|---|---|
| `FORGE_EMAIL` | secret | Atlassian account email of the app owner |
| `FORGE_API_TOKEN` | secret | Scoped API token; rotate if it leaks |
| `FORGE_SITE` | repository variable | Site hostname for staging installs (not a secret) |

Add required reviewers to the `production` environment to gate production deploys (available for private repositories on paid plans and for all public repositories). The Forge CLI major is pinned in the workflow so a new major cannot break the pipeline.

## Sharing an install link

1. Deploy to production.
2. In the Developer Console open Bursar, Distribution, Edit, set Sharing to "Sharing with anyone" and pick Jira and Confluence.
3. Copy the installation link. Installers must be site admins. Install on Jira first, then connect Confluence.
4. Test the link on a clean site.
5. To disable a leaked link, choose "Generate new link". This cannot be undone.
6. To use Bursar from an external MCP client, a site admin opens Atlassian Administration, Apps, the site, Connected apps, selects Bursar and enables its tools.

## Operations

- Usage: watch the Developer Console dashboard and act when a metric passes 60% of its free allowance.
- Logs: structured JSON, available through `forge logs` outside production.
- Dependencies: update `@forge/*` packages monthly and run `npm run check`; Forge CLI versions are supported for six months after release.
- Incidents: reproduce in staging, fix, and redeploy through the same gates.
