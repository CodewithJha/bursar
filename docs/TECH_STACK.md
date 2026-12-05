# Tech Stack

**Versions verified on 2026-12-05** against the npm registry (`registry.npmjs.org`), developer.atlassian.com. Re-run the verification commands in [Re-verifying versions](#re-verifying-versions) before the first install and again before submission. Never bump a version without running `npm run check`.

"Free" means: no paid plan, subscription or credit purchase is required to use it for this project. The owner is a student; every tool must stay free.

## Runtime and Forge platform

| Tool | Version | Why | Free? |
|---|---|---|---|
| Node.js (local and CI) | **24.x**, at least 24.22.1 (Forge CLI 16.0.0 `engines`: `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1`) | Matches the Forge function runtime | Yes (open source) |
| Forge function runtime | manifest `app.runtime.name: nodejs24.x` (docs list `nodejs24.x`, `nodejs22.x`, `nodejs20.x`) with `memoryMB: 256`, `architecture: arm64` | Newest supported runtime | Yes, inside the monthly allowance (Functions: 200,000 GB-s) |
| `@forge/cli` | **16.0.0** (published 2026-11-23). Pin the major in CI: `npm i -g @forge/cli@16` | Build, deploy, install, tunnel, lint. CLI versions are supported for 6 months | Yes |
| `@forge/api` | **8.5.1** | `route`, `requestJira`, `requestConfluence`, `requestTeamworkGraph` (backend) | Yes |
| `@forge/kvs` | **2.1.3** | Current storage package (key-value store and Custom Entity Store). Needs scope `storage:app`. The old `storage` export from `@forge/api` is unsupported since 2026-06-22 | Yes, inside allowance (KVS reads 0.1 GB, writes 0.1 GB per month) |
| `@forge/resolver` | **2.0.2** | Backend resolver definitions called by the UI through `invoke` | Yes |
| `@forge/bridge` | **7.4.0** | UI side: `invoke`, `view` (`view.theme.enable()`), `rovo.open`, `rovo.isEnabled`, `requestTeamworkGraph`, `events` | Yes |
| `@forge/react` | **12.6.0** (depends on React `^18.2.0`) | UI Kit for the optional issue panel only. Not used in the main Custom UI app | Yes |
| Forge manifest modules | `jira:globalPage` (Custom UI), `jira:issuePanel` (UI Kit, stretch), `function`, `action`, `rovo:agent`, `rovo:mcp`, optional `rovo:skill`, optional `scheduledTrigger` | See [ARCHITECTURE.md](ARCHITECTURE.md) | Yes |
| Rovo agent module | `rovo:agent`: `key`, `name` (max 30 chars), `prompt` (inline or `resource:` file, needs CLI 10.6.0+), `actions`, `skills`, `conversationStarters`. Status as of 2026-12-05: documented, last updated Oct 2, 2026 | The agent | Yes. Agent LLM usage on a site is governed by the customer's Rovo plan **[UNVERIFIED limits]** |
| Rovo action module | `action`: `key`, `name`, `function`, `actionVerb` (`GET`, `CREATE`, `UPDATE`, `DELETE`, `TRIGGER`), `description`, `inputs` (types `string`, `integer`, `number`, `boolean` only). 5 MB data limit. Automation-triggered agents do not call non-`GET` actions | Tools for the agent and MCP | Yes |
| Rovo MCP module | `rovo:mcp`: `key`, `name` (max 30), `tools` (action keys, at most 50). **Preview**, last updated Nov 24, 2026. One per app. From **2027-01-05** `app.rovo` (`tag` max 8 chars, `description` max 100, `keywords` combined max 50 chars) is mandatory. Endpoint: `https://mcp.atlassian.com/forge/<appId>` (the UUID part of `app.id`). The earlier plan's `/v1/forge/<installationId>` form is outdated | MCP exposure | Yes. Admin must enable tools in Atlassian Administration |
| Teamwork Graph API | Preview. Called with `requestTeamworkGraph` (from `@forge/api` with `api.asUser()`, or `@forge/bridge`). New apps may use **curated queries** or **persisted Cypher queries**; raw Cypher is unavailable. Curated queries cap `first` at 25. Scopes are granular, e.g. `read:graph:page:confluence`, `read:graph:issue:jira`, `read:graph:user:atlassian` | Related context | Yes |
| Jira REST | `POST /rest/api/3/search/jql` (enhanced search; the old `/search` was removed). Needs a bounded JQL, returns `nextPageToken` and `isLast`, **no `total`** | Linked work | Yes. Scope `read:jira-work` |
| Confluence REST v2 | `GET /wiki/api/v2/pages/{id}` and `POST /wiki/api/v2/pages` | Read letter, publish report | Yes. Scopes `read:page:confluence`, `write:page:confluence` |
| Forge demo site | `forge site provision`: Jira, Confluence, JSM, Rovo (enterprise editions), seeded data, active 90 days | Dev and test site | Yes |
| Forge MCP server and Forge AI plugin | `https://mcp.atlassian.com/v1/forge/mcp` (GA since 2026-03-03, no auth). Plugin: `forge-skills` (`atlassian/forge-skills` on GitHub) | Lets the coding agent read current Forge docs. Needs Node 22+ and Python 3 | Yes |

### Forge usage allowance (monthly, per app, from the pricing page read 2026-12-05)

Functions 200,000 GB-s; KVS reads 0.1 GB; KVS writes 0.1 GB; Logs 1 GB; SQL and Object Store not used. **LLM: 0 credits free, so no Forge LLM calls.** Usage across all environments counts. Sandbox usage (first 5 per production site) is exempt. The FAQ says developers must "provide billing details" once pricing applies; whether this is mandatory for dev-only use is **[UNVERIFIED]** (see [PRD risks](PRD.md#11-risks)).

## UI and 3D decision

### Decision: Custom UI (React 19 + Vite) for the main app; UI Kit only for the optional issue panel

| Criterion | UI Kit | Custom UI | Winner |
|---|---|---|---|
| Original visual identity (a stated requirement, 20% judging) | Atlassian-styled components only | Full control of HTML, CSS, fonts | Custom UI |
| 3D elements | Not possible directly (a `Frame` can host a Custom UI resource) | Native | Custom UI |
| Theming with Atlassian light/dark | Automatic | `view.theme.enable()` plus own CSS variables mapped to light and dark | Tie |
| Build speed for an agent | Fast for forms | Standard React + Vite, bigger surface | UI Kit slightly |
| Platform limits | Resource quota applies to both | Free apps: 75 MB and 250 files uploaded per week on production deploys (dev and staging unmetered) | Fine |

Custom UI rules from the docs (read 2026-12-05): the app runs in an iframe; all scripts and assets must come from the resource directory (no CDN scripts, no external fonts or images unless declared in `permissions.external`); no `fetch` from the frontend, use `invoke`; use relative asset paths (Vite `base: './'`); sandbox allows scripts, same-origin, forms, modals, downloads and pointer lock.

### 3D feasibility

**Decision (Phase 8, 2026-12-05): Spike A is PENDING a human browser check on the demo site.** The scenes ship with runtime detection: Bursar creates a WebGL context at load, and if that fails (or three.js throws while starting inside the Forge iframe) it draws the same three objects with CSS 3D. Both paths were verified only in local headless Chromium (software WebGL), not in Chrome, Firefox or Safari on the Jira site. Human step: open the deployed page in each browser and read `data-renderer` on `.scene-stage` (`webgl` = pass, `css` = fallback in use), note any CSP error in the console, and record the result here. Frame rate on real hardware is also unmeasured; rendering is on demand, so an idle page draws nothing.

| Question | Finding |
|---|---|
| Is a WebGL canvas allowed in Forge Custom UI? | **Not documented either way.** The documented iframe sandbox and feature policy do not mention WebGL, and bundled same-origin scripts are allowed. Treat as feasible but unproven. |
| Does three.js need CSP relaxation? | Bundled three.js does not need `unsafe-eval`. No CSP permission is expected if we use no external assets: procedural geometry only, no model loaders, no HDR environment maps, no workers, no `blob:` textures. If the browser console shows a CSP violation, add only the specific directive under `permissions.content` (options: `scripts`, `styles`, `fonts`; `blob:` and `unsafe-inline` are the allowed source tokens). |
| Go/no-go | **Phase 0 spike (30 minutes):** deploy a Custom UI page that renders a rotating box with three.js on the demo site in Chrome, Firefox and Safari. Pass: a WebGL context is created and it renders at 60 fps. Fail: use the CSS 3D fallback below. |

**Pick (if the spike passes):** `three` **0.187.0** (MIT, published 2026-10-30) with `@types/three` **0.187.0**, and `@react-three/fiber` **9.8.2** (MIT, peer `react >=19 <19.4`, `three >=0.156`) on React **19.3.1**. Do **not** add `@react-three/drei`: several helpers fetch assets from CDNs (environments, fonts) that the CSP blocks. Small controls are hand-written.

**Fallback (spike fails, or user has `prefers-reduced-motion`):** CSS 3D transforms (`transform-style: preserve-3d`, `perspective`) on DOM elements for the same three objects, same data, same accessibility. No extra dependency.

Performance and safety rules for 3D are in [DESIGN.md](DESIGN.md#3d-elements).

## Frontend (Custom UI), `frontend/package.json`

| Package | Version | Why | Free? |
|---|---|---|---|
| `react`, `react-dom` | **19.3.1** | UI | MIT |
| `vite` | **8.4.1** (Node `^20.19 \|\| >=22.12`) | Build to static files; `base: './'` | MIT |
| `@vitejs/plugin-react` | **6.3.1** | JSX transform | MIT |
| `three` / `@types/three` | **0.187.0** | 3D (only if spike passes) | MIT |
| `@react-three/fiber` | **9.8.2** | React renderer for three | MIT |
| `@forge/bridge` | **7.4.0** | Talk to the backend | Atlassian Developer Terms (free for Forge) |
| `@fontsource-variable/newsreader` | **5.3.0** | Display and narrative serif, self-hosted woff2 | OFL-1.1 |
| `@fontsource/ibm-plex-sans` | **5.3.0** | UI sans | OFL-1.1 |
| `@fontsource/ibm-plex-mono` | **5.3.0** | Figures, issue keys | OFL-1.1 |
| `zod` | **4.6.7** | Validate resolver responses against shared contracts | MIT |

## Backend, root `package.json`

| Package | Version | Why | Free? |
|---|---|---|---|
| `@forge/api`, `@forge/kvs`, `@forge/resolver` | 8.5.1, 2.1.3, 2.0.2 | See above | Atlassian Developer Terms |
| `zod` | **4.6.7** | Validation at every boundary; shared contracts | MIT |

Not used: `@forge/sql` (4.0.11; storage need is small and SQL has compute-hour billing), `@forge/events` (3.0.11; no async queue in MVP), `@forge/teamwork-graph` (5.4.1; npm licence field says `UNLICENSED`; Teamwork Graph is reached through `requestTeamworkGraph`), `@forge/react` in the main app.

## Dev tooling (root `devDependencies`)

| Package | Version | Why | Free? |
|---|---|---|---|
| `typescript` | **5.9.3** (pinned on purpose: latest is 7.0.2, but `typescript-eslint` 8.74.0 supports `>=4.8.4 <6.1.0`, and the Forge CLI package is itself built with 5.9.2) | Strict typing | Apache-2.0 |
| `@types/node` | **^24.19.4** (matches Node 24) | Node types | MIT |
| `vitest` + `@vitest/coverage-v8` | **5.1.2** (Node `^22.12 \|\| ^24`) | Unit and component tests (Jest 30.5.2 is the alternative; Vitest shares the Vite config) | MIT |
| `jsdom` | **31.0.1** | DOM for component tests | MIT |
| `@testing-library/react` / `@testing-library/jest-dom` | **16.3.3** / **8.0.0** | Component tests | MIT |
| `yaml` | **2.9.1** | Parse `manifest.yml` in the manifest-consistency test | ISC |
| `eslint` | **10.16.0** | Lint | MIT |
| `@eslint/js` | **10.0.1** | Base rules | MIT |
| `typescript-eslint` | **8.74.0** | TS rules | MIT |
| `eslint-config-prettier` | **10.1.9** | Disable style rules that clash with Prettier | MIT |
| `prettier` | **3.10.2** | Formatting | MIT |
| `@playwright/test` + `@axe-core/playwright` | **1.65.2** / **4.14.1** | Optional accessibility check of the built frontend (MPL-2.0 / Apache-2.0) | Free |

## Delivery and AI tooling

| Tool | Version | Why | Free? |
|---|---|---|---|
| GitHub Actions | `actions/checkout@v7` (v7.0.1), `actions/setup-node@v7` (v7.2.0) | CI | Free tier (private repo minutes are limited; make the repo public before judging, which is required anyway) |



## Free-service check

| Service | Cost | Note |
|---|---|---|
| Forge platform, demo site, Rovo on demo site | Free within allowance and 90 days | Re-provision when the demo site expires |
| GitHub (repo, Actions) | Free | Public repo needed for submission |
| YouTube | Free | Public video under 5 minutes |
| OBS Studio, DaVinci Resolve (free edition) | Free | Recording and editing |
| Forge LLMs | **Paid, no free allowance: not used** | |
| Atlassian Marketplace listing | Multi-product Forge apps must be paid listings: **not used** | |

## Re-verifying versions

```bash
for p in @forge/cli @forge/api @forge/kvs @forge/resolver @forge/bridge @forge/react \
         react react-dom vite @vitejs/plugin-react three @types/three @react-three/fiber \
         zod vitest eslint typescript-eslint prettier jsdom; do
  echo -n "$p "; npm view "$p" version
done
npm view @forge/cli engines
npm view typescript-eslint peerDependencies
npm view @react-three/fiber peerDependencies
```

Platform facts to re-read before submission: runtime list (`/platform/forge/runtime-reference/`), `rovo:mcp` and `app.rovo` (`/platform/forge/manifest-reference/`), pricing (`/platform/forge/forge-platform-pricing/`).

## Spike B (build) result

Decision: PASS (2026-12-05). `forge deploy -e development --non-interactive` bundles nested TypeScript under `src/` and accepts the `resource:` agent prompt on the stub `rovo:agent` (no manifest error). Forge's ts-loader reads the root `tsconfig.json` and emits nothing when `noEmit` is set, so `noEmit` is not in `tsconfig.base.json`; `npm run typecheck` passes `--noEmit` on the command line instead.

## Unverified items

| Item | Why unverified | How to resolve |
|---|---|---|
| WebGL inside the Custom UI iframe | Not documented | Phase 0 spike |
| Forge TypeScript template, `src/` handler paths and `resource:` prompt files with CLI 16 | Not built yet | Phase 0 |
| Latest Node 24 patch beyond the CLI minimum | Not looked up | `node --version` |
| Rovo plan limits for agent usage on judge sites | No public figure found | Test on a second site |
| `graph:connector` availability and scopes | Not read | Only if the stretch is attempted |
