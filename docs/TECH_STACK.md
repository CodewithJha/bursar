# Tech stack

Everything here is free to use. Versions are pinned in `package.json` and `frontend/package.json`; run `npm run check` after any bump.

## Platform

| Piece | Choice | Notes |
|---|---|---|
| Runtime | Forge `nodejs24.x`, 256 MB, arm64 | Local and CI use Node 24 (`.nvmrc`) |
| Modules | `jira:globalPage` (Custom UI), `function`, `action`, `rovo:agent`, `rovo:mcp` | See [ARCHITECTURE.md](ARCHITECTURE.md) |
| Storage | Custom Entity Store via `@forge/kvs` (scope `storage:app`) | Four entities, schema-versioned |
| Jira | `POST /rest/api/3/search/jql` with a bounded JQL and `nextPageToken` paging | Scope `read:jira-work` |
| Confluence | REST v2 `pages` (read the award letter, publish the report) | Scopes `read:page:confluence`, `write:page:confluence` |
| Teamwork Graph | Curated queries through `requestTeamworkGraph`, run as the current user | Preview API; graph read scopes |
| Rovo | One agent (Bursar Advisor) and one MCP module with four read-only tools | No Forge LLM calls, so no usage cost |

## Backend

| Package | Purpose |
|---|---|
| `@forge/api`, `@forge/kvs`, `@forge/resolver` | Forge requests, storage and resolvers (imported only in `adapters` and `handlers`) |
| `zod` | Validation at every boundary and the shared contracts |
| TypeScript (strict), Vitest, ESLint, Prettier | Language, tests, lint and format |

## Frontend (Custom UI)

| Package | Purpose |
|---|---|
| React 19, Vite | UI and build |
| `@forge/bridge` | `invoke`, theme and Rovo hooks |
| `three`, `@react-three/fiber` | Three small 3D scenes, loaded lazily; a CSS 3D fallback renders when WebGL is unavailable |
| Fontsource (Newsreader, IBM Plex Sans, IBM Plex Mono) | Self-hosted fonts, no external requests |
| Testing Library, jsdom, `@axe-core/playwright` | Component tests and the accessibility check |

Custom UI runs in an iframe, so all scripts and assets are bundled; there is no external CDN and no `fetch` from the browser. The UI talks to the backend only through `invoke`.

## Free-service check

| Service | Cost |
|---|---|
| Forge platform, developer sites, Rovo on developer sites | Free within the monthly allowance |
| GitHub repository and Actions | Free tier |
| Forge-hosted LLMs | Not used |
| Atlassian Marketplace listing | Not used |

## Updating dependencies

```bash
npm view @forge/cli version       # check before bumping
npm outdated && npm outdated --prefix frontend
npm run check
```
