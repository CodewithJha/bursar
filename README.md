# Bursar

**Grant-compliance co-pilot for nonprofits that already run on Jira and Confluence.**
Built on Atlassian Forge for Codegeist 2026 (category: Specialized Industries).

> Status: **built and deployed to the development environment; staging and production releases pending.** See [Status](#status).

## The problem

A funder's award letter says what must be delivered, by when, and under which restrictions. The work happens in Jira, the evidence sits in Confluence, and the funder report is written by hand the night before the deadline. Dedicated grant software is paid, lives outside Jira, and cannot see the real work. Generic AI summarisers invent numbers.

## How Bursar works

1. **Capture.** Point the Rovo agent at a Confluence page that holds the award letter. It proposes structured obligations (deliverables, indicators, report dates, restrictions). You confirm; nothing is saved silently. A manual form works without Rovo.
2. **Link.** Attach Jira epics, issues or a JQL filter to each deliverable.
3. **Track.** Progress and health (On track, At risk, Overdue) are computed by code from linked Jira work. AI never produces a number.
4. **Report.** Bursar builds an evidence pack for a reporting period. The agent writes the narrative around it. Every claim must cite a Jira issue or Confluence page, and uncited claims are rejected. The result is published to Confluence with gaps listed, not hidden.
5. **Ask from anywhere.** The same read-only tools are available in Jira, Rovo chat and any MCP client.

Data stays in Forge storage on the customer's site. There is no external egress and no paid AI service.

## Doc map

| Doc | Purpose |
|---|---|
| [AGENTS.md](AGENTS.md) | Rules and commands for coding agents (start here when building) |
| [docs/PRD.md](docs/PRD.md) | Product requirements, scope, acceptance criteria, judging map |
| [docs/TECH_STACK.md](docs/TECH_STACK.md) | Exact versions, free-tier confirmation, UI and 3D decision |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layers, modules, data model, flows, permissions, diagram |
| [docs/ENGINEERING.md](docs/ENGINEERING.md) | Engineering standards: structure, config, errors, tests, review checklist |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Environments, deploy and release guide, CI/CD, sharing for judges |
| [docs/PHASES.md](docs/PHASES.md) | Phase plan with exit criteria and ready-to-paste agent prompts |
| [docs/DESIGN.md](docs/DESIGN.md) | Visual system, 3D elements, accessibility |
| [docs/DEMO.md](docs/DEMO.md) | Demo video script (under 5 minutes) |
| [docs/SUBMISSION.md](docs/SUBMISSION.md) | Devpost submission checklist |

## Install

### Try it on a dev site

Requires an Atlassian account and Node.js 24 (see `.nvmrc`). The Forge CLI is a pinned dev dependency, so run it through `npx`.

```bash
npm ci && npm ci --prefix frontend
npm run build:frontend
npx forge login                  # Atlassian email + scoped API token
npx forge deploy -e development
npx forge install -e development --site <site>.atlassian.net --product jira
npx forge install -e development --site <site>.atlassian.net --product confluence
```

Install on Jira first, then Confluence. After a scope change, run `npx forge install --upgrade` for both products with `--confirm-scopes`. Use `npx forge tunnel` for live development. Run `npm run check` before every commit.

Configuration lives in Forge environment variables, never in code. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#configuration-reference).

### Install from the Marketplace-free link

Installation link: `TODO(developer console, Distribution page)`. Installers must be site admins.

## Screenshots

`TODO(docs/screenshots/: dashboard, grant detail, report pack, published Confluence report)`

Demo video: `TODO(YouTube link)`

## Status

| Area | State |
|---|---|
| Idea, research, rules review | Done |
| Docs set | Done |
| Code (phases 0 to 8) | Done; `npm run check` green |
| Hardening and CI (phase 9) | Scopes audited, deploy workflow added (manual trigger only) |
| Staging and production release | Pending |
| Install link | Pending |
| Submission | Due **Dec 23, 2026, 01:30 AM IST** (Dec 22, 12:00 pm PST). Target submitting by Dec 21 |

## License

MIT. See [LICENSE](LICENSE). Copyright (c) 2026 Priyanshu Jha.
