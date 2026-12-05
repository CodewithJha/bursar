# Bursar

**Grant-compliance co-pilot for nonprofits that already run on Jira and Confluence.**
Built on Atlassian Forge for Codegeist 2026 (category: Specialized Industries).

> Status: **planning complete, build not started.** All docs in this repo were checked against live sources on **2026-12-05**. See [Status](#status).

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

## Setup

Requires an Atlassian account and Node.js 24 (see `.nvmrc`). Commands are final once Phase 0 of [docs/PHASES.md](docs/PHASES.md) is done.

```bash
# 1. Tooling
npm install -g @forge/cli@16
forge login                      # Atlassian email + scoped API token (stdin: forge login --read-token)

# 2. Test site (free demo site, 90 days, Jira + Confluence + Rovo)
forge site provision

# 3. App
npm ci && npm ci --prefix frontend
forge register                   # first time only: writes the app id into manifest.yml (check with `forge create` flow, see PHASES.md Phase 0)
npm run deploy:dev
forge install --demo-site
npm run tunnel                   # live development
```

Configuration lives in Forge environment variables, never in code. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#configuration-reference).

Placeholders to fill in as the project progresses:

- Demo video: `TODO(YouTube link)`
- Installation link: `TODO(developer console, Distribution page)`
- Screenshots: `docs/screenshots/` `TODO`

## Status

| Area | State |
|---|---|
| Idea, research, rules review | Done |
| Docs set | Done (this repo) |
| Code | Not started (Phase 0 next) |
| Submission | Due **Dec 23, 2026, 01:30 AM IST** (Dec 22, 12:00 pm PST). Target submitting by Dec 21 |

## License

MIT. See [LICENSE](LICENSE). Copyright (c) 2026 Priyanshu Jha.
