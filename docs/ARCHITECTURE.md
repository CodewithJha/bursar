# Architecture

Facts verified against developer.atlassian.com on 2026-12-05. Engineering rules that govern this design are in [ENGINEERING.md](ENGINEERING.md).

## Principles

1. **Facts come from code, prose comes from the model.** Health, progress, dates and citations are pure functions. The Rovo agent only writes sentences around tool output.
2. **Strict layers.** Dependencies point one way: `handlers -> services -> domain`, with `services -> ports` and `adapters` implementing the ports. Domain has no I/O.
3. **Everything behind a port.** Jira, Confluence, Teamwork Graph and storage are interfaces; tests use in-memory fakes.
4. **Validate at every boundary.** zod on resolver inputs, action inputs, storage reads, and external API responses.
5. **No literals.** Thresholds, limits, keys, entity names and error codes live in `src/config`. Tunables come from Forge environment variables.
6. **Runs on Atlassian.** No `fetch` to external hosts. Calls run `asUser()` so users only see what they may see.

## Diagram

```mermaid
flowchart LR
  subgraph Site["Customer Atlassian site (Runs on Atlassian)"]
    UI["Custom UI global page<br/>React 19 + Vite, 3D canvas"]
    AG["Rovo agent<br/>Bursar Advisor"]
    MCP["rovo:mcp<br/>4 read-only tools"]
    subgraph Backend["Forge functions (Node 24)"]
      H["handlers<br/>resolvers + actions + triggers"]
      S["services<br/>grant, link, status, report, context"]
      D["domain (pure)<br/>health, progress, schedule, evidence, citations"]
      P["ports (interfaces)"]
      A["adapters<br/>jira, confluence, twg, storage"]
    end
    KVS[("Custom Entity Store<br/>grant, obligation, link, reportrun")]
    JIRA["Jira REST<br/>search/jql"]
    CONF["Confluence REST v2<br/>pages"]
    TWG["Teamwork Graph<br/>curated queries"]
    SCH["scheduledTrigger<br/>(stretch)"]
  end
  EXT["External MCP client"]
  UI -->|"invoke (typed contracts)"| H
  AG -->|actions| H
  MCP -->|GET actions| H
  EXT -->|"OAuth 2.1, admin enables tools"| MCP
  H --> S --> D
  S --> P --> A
  A --> KVS
  A -->|asUser| JIRA
  A -->|asUser| CONF
  A -->|asUser| TWG
  SCH --> H
```

## Layers and modules

Repository layout (created phase by phase, see [PHASES.md](PHASES.md)):

```
src/
  index.ts                 # re-exports handler functions named in manifest.yml; no logic
  config/
    constants.ts           # domain thresholds, limits, regexes (single source)
    env.ts                 # reads and validates Forge env vars with zod; typed Config
    keys.ts                # entity names, action keys, resolver names, error codes
  contracts/               # zod schemas + inferred types shared with the frontend (the ONLY src dir the frontend may import)
  domain/                  # pure TypeScript, no imports from outside config/contracts
    health.ts  progress.ts  schedule.ts  evidence.ts  citations.ts  restrictions.ts
  services/                # use cases; depend on ports, not adapters
    ports.ts               # JiraPort, ConfluencePort, GraphPort, StoragePort, ClockPort, LoggerPort
    grantService.ts  linkService.ts  statusService.ts  reportService.ts  contextService.ts
  adapters/                # the only code that imports @forge/api and @forge/kvs
    jira/  confluence/  twg/  storage/
  handlers/
    resolvers.ts           # UI resolvers, thin: parse -> service -> envelope
    actions/               # one file per Rovo action, thin
    triggers/              # scheduledTrigger (stretch)
  storage/migrations/      # versioned schema migrations
  observability/logger.ts
  testing/                 # in-memory fakes, fixtures (never imported by production code)
frontend/
  src/app/  src/features/{grants,grant-detail,report,onboarding}/  src/components/
  src/three/               # lazy-loaded 3D scene components
  src/design/tokens.css    # CSS variables from DESIGN.md
  src/lib/api.ts           # typed invoke client using src/contracts
resource/agent/prompts/    # agent prompt files (resource: syntax)
skills/                    # optional rovo:skill folders
manifest.yml
```

Dependency rules (enforced by ESLint `no-restricted-imports`, see ENGINEERING.md):

| From | May import | Must not import |
|---|---|---|
| `domain` | `config`, `contracts` | everything else, any I/O library, `@forge/*` |
| `services` | `domain`, `config`, `contracts`, `ports` | `adapters`, `@forge/*` |
| `adapters` | `services/ports`, `config`, `contracts`, `@forge/*` | `handlers` |
| `handlers` | `services`, `adapters` (composition root only), `config`, `contracts` | `domain` directly |
| `frontend` | `src/contracts`, `@forge/bridge` | any other `src` directory |

Composition root: `src/handlers/container.ts` builds adapters once per invocation and injects them into services. Tests build the same services with fakes.

## Data model

Storage is the Custom Entity Store through `@forge/kvs` (scope `storage:app`). Declared in `manifest.yml` under `app.storage.entities`.

**Schema lock-in:** once an app is deployed to staging or production, entities, attributes and already-deployed indexes cannot be deleted (Atlassian docs). New attributes can be added. Therefore: keep indexes few, put evolving fields inside the `payload` attribute (type `any`), and carry a `schemaVersion` integer on every record. Freeze the entity list at the end of Phase 1, before the first staging deploy. Entity names are 3 to 60 chars of `a-z0-9:-_.`; at most 20 entities, 7 custom indexes and 50 attributes per entity; objects up to 240 KiB; keys up to 500 chars.

| Entity | Key | Attributes (typed) | Indexes | Notes |
|---|---|---|---|---|
| `grant` | `grantId` (UUID v4) | `grantId` string, `status` string (`draft`, `active`, `closed`), `nextReportDue` string (ISO date; `9999-12-31` when no report is scheduled), `schemaVersion` integer, `payload` any | `by-status-due`: partition `status`, range `nextReportDue` | payload: funder, title, amount, currency, period start and end, source page id, created and updated, optional `health` (`status`, `reasons`, `computedAt`; saved by `getGrantStatus` so the list needs no Jira calls) |
| `obligation` | `obligationId` (UUID v4) | `obligationId` string, `grantId` string, `kind` string (`deliverable`, `indicator`, `report`, `restriction`), `dueDate` string (optional), `createdAt` string, `schemaVersion` integer, `payload` any | `by-grant`: partition `grantId`, range `createdAt` | payload: title, description, target, unit, window start, `restrictionText` |
| `link` | `linkId` (UUID v4) | `linkId` string, `grantId` string, `obligationId` string, `createdAt` string, `schemaVersion` integer, `payload` any | `by-obligation`: partition `obligationId`, range `createdAt` | payload: `type` (`issue`, `epic`, `jql`), value, label |
| `reportrun` | `reportRunId` (UUID v4) | `reportRunId` string, `grantId` string, `createdAt` string, `schemaVersion` integer, `payload` any | `by-grant`: partition `grantId`, range `createdAt` | payload: `periodStart`, `periodEnd`, status, confluence page id and url, citation count, gaps count |

Every record repeats its id as an attribute (the key is the same value). Every index declares a range attribute, and index range attributes are always present on a record, so no record can drop out of a listing (a grant with no report scheduled stores `9999-12-31`). A test compares the manifest with `src/config/keys.ts` and the contract schemas.

Plain key-value (not entity): `meta:schema` holds `{ version, migratedAt }` for the migration runner; `meta:migration-lock` is a short-TTL lock.

Timestamps and dates are ISO 8601 strings in UTC. Money is an integer in minor units plus a currency code. IDs are generated by `crypto.randomUUID()`.

Limits (all in `config/constants.ts`): max obligations per grant, max links per obligation, max JQL length, max letter characters, max Jira pages per status call, query page size (Forge returns 10 by default, 100 at most). No unbounded reads: every list call takes a limit and cursor.

### Schema migrations

`src/storage/migrations/` holds ordered migrations `v1.ts`, `v2.ts`, ... each exporting `{ version, up(store) }`. The runner reads `meta:schema`, applies pending migrations in order, writes the new version after each success, and is idempotent. Read paths also tolerate older `schemaVersion` values by running a pure `upgradeRecord()` per entity (lazy upgrade), so a half-finished migration never blocks users. Migrations run on first call after deploy (guarded by a lock key with a TTL) and from a documented admin resolver, not at import time.

## Domain rules (pure functions, unit-tested)

| Module | Function | Rule |
|---|---|---|
| `progress.ts` | `computeProgress(linkedWork, mode)` | `done / total` by count (default) or by story points when every issue has points; `total = 0` returns `unlinked` |
| `schedule.ts` | `daysToNext(reports, today)`, `elapsedRatio(start, due, today)` | Clamped 0 to 1; no timers, `today` is injected |
| `health.ts` | `computeHealth(input, thresholds)` | `complete` if progress is 1. `overdue` if today is past due and progress is below 1. `at_risk` if `elapsedRatio - progress > AT_RISK_GAP`, or any linked work is blocked or overdue, or a report is due within `REPORT_LEAD_DAYS` while the gap is positive. `unlinked` if no links. Otherwise `on_track`. Always returns `reasons[]` |
| `evidence.ts` | `buildEvidencePack(obligations, completedWork, period)` | Per deliverable: completed issues in the period, counts, and `gaps[]` (for example "Indicator 3: 0 completed"). A deliverable with a target is a gap when fewer **issues** are completed than the target; story-point targets are a later option |
| `citations.ts` | `extractCitations(text)`, `validateCitations(text, pack)` | Citation token format from config (`[KEY-123]`); rejects unknown keys and sentences with figures but no citation |
| `restrictions.ts` | `checkRestrictions(...)` | Stretch; rule-based only |

Defaults in `config/constants.ts`: `AT_RISK_GAP = 0.15`, `REPORT_LEAD_DAYS = 14`. Overridable per environment (see [DEPLOYMENT.md](DEPLOYMENT.md#configuration-reference)).

## Flows

### 1. Capture an award letter

1. User opens Rovo chat and picks Bursar Advisor, or clicks "Ask the agent" in the app (`rovo.open`, shown only if `rovo.isEnabled()`).
2. Agent calls action `get-award-letter-text` (`GET`) with a page id. The adapter reads the page with `requestConfluence` as the user, converts to plain text, truncates to `MAX_LETTER_CHARS` and flags truncation.
3. The agent's own model proposes JSON. It shows a preview and asks for confirmation (prompt rule).
4. On yes, the agent calls `save-grant-draft` (`CREATE`) with one `grantJson` string input. The service parses and validates with zod. Invalid input returns field errors; valid input is written atomically as `draft`. The user activates it in the app.

Action inputs may be wrong (the model extracts them), so authorisation never depends on inputs; identity comes from `context` and every call runs `asUser()`.

### 2. Link work and compute status

UI calls resolver `linkWork`, then `getGrantStatus`. `statusService` loads obligations and links (storage port), asks the Jira port for issues per link with a bounded JQL (`project in (...)` or key list), pages with `nextPageToken` up to `MAX_JIRA_PAGES`, requests only needed fields, and marks `truncated`. The domain computes progress and health. The overall health is saved on the grant payload (`health`, additive and optional, so no migration or `schemaVersion` bump); `listGrants` returns it and rows refresh themselves on demand.

### 3. Draft and publish a report

1. `build-report-pack(grantId, periodStart, periodEnd)` returns the deterministic evidence pack, including the allowed citation keys.
2. The agent writes the narrative, citing keys in `[KEY-123]` form.
3. `publish-report(grantId, periodStart, periodEnd, narrativeMarkdown)` runs `validateCitations`; on failure it returns `{ status: 'rejected', rejected: [...] }` with the offending sentences and publishes nothing, so the agent can fix them. The narrative is optional for the UI, which lets the server write a cited one from the pack. On success the Confluence adapter creates a child page of the grant's award-letter page (`sourcePageId`, same space; `POST /wiki/api/v2/pages`) with the narrative, the per-deliverable evidence table with links, and a Gaps section; a `reportrun` record is stored.

### 4. MCP and agent tools

`rovo:mcp` (`bursar-mcp`) lists four `GET` actions: `list-grants`, `get-grant-status`, `build-report-pack`, `find-related-context`. The same handlers serve the agent and external clients; invoking user permissions apply. `app.rovo` metadata (tag `bursar`) is defined.

### 5. Related context (Teamwork Graph)

`contextService.findRelated(grantId, cloudId)` (resolver and action `findRelatedContext`; `cloudId` comes from the platform `context` in the payload) uses curated queries starting from the award-letter Confluence page (for example linked pages, contributors and owners) and the grant's Jira space. Results are filtered in code (curated queries return at most 25 per page), paginated with `endCursor`, and HTTP 200 responses with an `errors` array are treated as partial failure ("possibly incomplete"). Exact query fields are confirmed by introspection in Phase 7; do not rely on the catalogue in this doc.

#### Teamwork Graph queries (Phase 7 spike)

Introspected on 2026-12-05 from `GET https://<site>.atlassian.net/gateway/api/graphql/twg/schema` (SDL; Basic auth works there). The Query root exposes only curated, fixed lookups, each a Relay-style connection with `first` (at most 25) and `after`. The chosen documents were validated against the SDL with `graphql@16` `validate`; they live in `src/adapters/twg/queries.ts`.

| Query | Arguments | Selected fields | Use |
|---|---|---|---|
| `confluencePageLinkedConfluencePages` | `id`: page ARI `ari:cloud:confluence:{cloudId}:page/{pageId}` | `... on ConfluencePage { id title webUrl }` | Pages linked from the award letter |
| `confluencePageContributors` | same | `... on AtlassianUser { id name }` | Who worked on the award letter |
| `jiraSpaceWorkItems` | `spaceAri`: `ari:cloud:jira:{cloudId}:project/{projectId}` | `... on JiraWorkItem { id key summary webUrl }` | Work in the grant's Jira project |

Every connection returns `edges[].node` and `pageInfo { hasNextPage endCursor }`. Responses are `{ data, errors }`; a non-empty `errors` marks the result partial even on HTTP 200.

Findings:
- The TWG gateway **rejects API tokens** (HTTP 401 "API tokens are not supported for TWG endpoint"), so queries cannot be exercised with curl; only the schema download works. Queries run only through `requestTeamworkGraph` as a signed-in user, which is why live results are verified on the dev site rather than in this spike.
- The cloud id for the ARIs comes from the invocation `context.cloudId`; the Jira project id comes from `GET /rest/api/3/project/{key}` for the key prefix of a linked issue.
- Scopes: `read:graph:page:confluence`, `read:graph:issue:jira`, `read:graph:user:atlassian` (the three the product docs list for page, work-item and user nodes). Adjust only if a deployed call fails with a missing-scope error.

## Permissions and egress

Minimum scopes (verify with `forge lint` and a deploy; add only what a failing call requires):

| Scope | Why |
|---|---|
| `storage:app` | Custom Entity Store |
| `read:jira-work` | JQL search and issue reads |
| `read:page:confluence` | Read the award letter |
| `write:page:confluence` | Publish the report |
| `read:graph:page:confluence`, `read:graph:issue:jira`, `read:graph:user:atlassian` | Teamwork Graph reads (adjust to the objects the chosen queries return) |
| `write:jira-work` | Stretch only: comment on the linked epic |

- No `permissions.external` entries; no `fetch` to other hosts. Custom UI CSP: no external scripts, styles, fonts or images; assets are bundled.
- Teamwork Graph calls always run as the current user.
- Env vars are never sent to the browser; the `getPublicConfig` resolver returns an allow-listed subset.
- App compatibility: `app.compatibility` with Jira `required: true` and Confluence `required: false`, so Confluence calls work when connected and the MCP installation context is Jira. **Decide before the first deploy: the compatibility model cannot be changed afterwards.**

## Error handling and observability

- Typed `AppError(code, message, { retryable, cause })` with codes from `config/keys.ts`. Services throw; handlers catch and return an envelope `{ ok: true, data, warnings }` or `{ ok: false, error: { code, message } }`. Actions never throw raw errors into Rovo.
- Jira 429 and 5xx: bounded retries with backoff using `Retry-After` when present, then `retryable` error.
- Logger writes one JSON line per event with level, event name, correlation id, and non-sensitive fields only. Letter text, tokens and account ids in clear are never logged. Log volume is budgeted (1 GB per month free).
- Invalid stored data (failed zod parse) is logged with the key and skipped, never crashes a list.

## Performance budget

| Item | Budget |
|---|---|
| `listGrants` (up to 50 grants) | p95 under 1.5 s; one index query, no Jira calls |
| `getGrantStatus` | p95 under 3 s; at most `MAX_JIRA_PAGES` Jira pages, fields limited |
| Function memory | 256 MB |
| Initial JS (excluding 3D chunk) | at most 250 KB gzip |
| 3D chunk (lazy after first paint) | at most 350 KB gzip |
| Fonts | at most 4 woff2 files, latin subset |
| Storage | No unbounded reads; record size well under 240 KiB; free-tier KVS volume tracked in the Developer Console |

## Extensibility

New integrations add an adapter and a port method; new obligation kinds add a domain function and a union member; schema changes add a migration. No module outside `adapters` knows Forge exists, so the domain and services can move to another host.
