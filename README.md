<h1 align="center">Bursar</h1>

<p align="center"><strong>Grant obligations, tracked from the Jira work that fulfils them.</strong><br/>
A Forge app for nonprofits that already run on Jira and Confluence.</p>

<p align="center">
  <a href="https://github.com/CodewithJha/bursar/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/CodewithJha/bursar/ci.yml?branch=main&label=CI&logo=githubactions&logoColor=white&color=2EA043"></a>
  <img alt="Version" src="https://img.shields.io/badge/version-v1.0.1-A9481F">
  <img alt="Atlassian Forge" src="https://img.shields.io/badge/Atlassian-Forge-0052CC?logo=atlassian&logoColor=white">
  <img alt="Jira and Confluence" src="https://img.shields.io/badge/Jira%20%2B%20Confluence-Rovo-2B5A5E">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Node 24" src="https://img.shields.io/badge/Node-24-5FA04E?logo=nodedotjs&logoColor=white">
  <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-6E7781"></a>
</p>

<p align="center"><a href="https://youtu.be/6J2jYAjAaP4"><strong>Watch the 4-minute demo video</strong></a></p>

<p align="center">
  <a href="#install">Install</a> &middot;
  <a href="#how-data-flows">Data flow</a> &middot;
  <a href="#architecture">Architecture</a> &middot;
  <a href="#quickstart-for-developers">Quickstart</a> &middot;
  <a href="#documentation">Docs</a>
</p>

---

A funder's award letter says what must be delivered, by when, and under which restrictions. The work happens in Jira, the evidence sits in Confluence, and the report is written by hand the night before it is due. Bursar connects the three: it reads the letter, links each obligation to real Jira work, computes where every grant stands, and publishes a funder report in which every claim cites an issue.

| | Step | What happens | Who decides |
|---|---|---|---|
| **1** | Capture | The Rovo agent reads an award letter in Confluence and proposes obligations. Nothing is saved until you confirm | You |
| **2** | Link | Attach epics, issues or a JQL filter to each deliverable | You |
| **3** | Track | Progress and health (on track, at risk, overdue) are computed from the linked work | Code |
| **4** | Report | An evidence pack is built per period; the narrative must cite issue keys or it is rejected | Code, then the agent |
| **5** | Ask | The same read-only tools answer questions in Jira, Rovo chat and any MCP client | Code |

## Features

| | | |
|---|---|---|
| **Explainable health**<br/>Every status lists the reasons behind it. No figure is ever produced by a model. | **Cited reports**<br/>A report is refused if a sentence with a number has no valid issue citation. Gaps are listed, not hidden. | **Related context**<br/>Teamwork Graph surfaces linked pages, contributors and Jira work for each grant. |
| **Three live views**<br/>Folio Stack, Obligation Rail and Evidence Seal, with a CSS 3D fallback and text equivalents. | **Runs on Atlassian**<br/>Data stays in Forge storage on your site. No external hosts, no paid AI service. | **Open to agents**<br/>Rovo agent for chat and a read-only MCP module for external clients. |

## How data flows

```mermaid
flowchart LR
  classDef atlassian fill:#DEEBFF,stroke:#0052CC,color:#172B4D
  classDef bursar fill:#FBEFE8,stroke:#A9481F,color:#3B1D0E
  classDef store fill:#E3F1E8,stroke:#3A6249,color:#16301F
  classDef output fill:#FFF4D6,stroke:#7A5400,color:#3D2A00
  classDef agent fill:#E1F0F1,stroke:#2B5A5E,color:#0F2C2F

  subgraph SRC["Your Atlassian site"]
    direction TB
    LETTER["<b>Confluence</b><br/>award letter"]:::atlassian
    ISSUES["<b>Jira</b><br/>epics and issues"]:::atlassian
    TWG["<b>Teamwork Graph</b><br/>related pages, people, work"]:::atlassian
  end

  subgraph WHO["People and agents"]
    direction TB
    UI["<b>Custom UI</b><br/>grants and 3D views"]:::bursar
    AGENT["<b>Rovo agent</b><br/>drafts grants, writes narrative"]:::agent
    MCP["<b>Rovo chat, MCP clients</b><br/>4 read-only tools"]:::agent
  end

  subgraph FORGE["Bursar on Forge"]
    direction TB
    API["<b>Resolvers and actions</b><br/>every input validated"]:::bursar
    STORE[("<b>Forge storage</b><br/>grants, obligations,<br/>links, report runs")]:::store
    CALC["<b>Domain code</b><br/>progress, health, evidence"]:::bursar
  end

  PACK["<b>Evidence pack</b><br/>issues per deliverable, plus gaps"]:::output
  REPORT["<b>Confluence report</b><br/>every claim cites an issue"]:::output

  SRC -->|"read as the user"| API
  WHO <-->|"confirmed drafts, tools"| API
  API <--> STORE
  API --> CALC
  CALC --> PACK
  PACK -->|"citation check, then publish"| REPORT

  style SRC fill:#F4F8FF,stroke:#0052CC,stroke-dasharray:4 3
  style WHO fill:#F2F9F9,stroke:#2B5A5E,stroke-dasharray:4 3
  style FORGE fill:#FFFAF6,stroke:#A9481F,stroke-dasharray:4 3
```

## Architecture

Dependencies point one way. The domain is pure, services depend on ports, and only adapters know that Forge exists.

```mermaid
flowchart TB
  classDef edge fill:#FBEFE8,stroke:#A9481F,color:#3B1D0E
  classDef core fill:#E3F1E8,stroke:#3A6249,color:#16301F
  classDef port fill:#FFF4D6,stroke:#7A5400,color:#3D2A00
  classDef ext fill:#DEEBFF,stroke:#0052CC,color:#172B4D
  classDef shared fill:#ECEAF3,stroke:#59527A,color:#25213B

  FE["<b>frontend</b><br/>React 19, Vite, three.js"]:::edge
  H["<b>handlers</b><br/>resolvers, actions, composition root"]:::edge
  S["<b>services</b><br/>grant, link, status, report, context"]:::core
  D["<b>domain</b><br/>progress, health, schedule, evidence, citations"]:::core
  P{{"<b>ports</b><br/>Jira, Confluence, Graph, Storage, Clock"}}:::port
  A["<b>adapters</b><br/>jira, confluence, twg, storage"]:::edge
  X["<b>Atlassian APIs</b><br/>Jira REST, Confluence REST v2,<br/>Teamwork Graph, Forge storage"]:::ext
  C["<b>contracts and config</b><br/>zod schemas, constants, env, keys<br/>(importable from every layer)"]:::shared

  FE -->|"invoke"| H
  H --> S
  S --> D
  S --> P
  A -.->|"implements"| P
  A --> X
  D -.-> C
```

### Diagrams

Five diagrams, drawn to match the code and `manifest.yml`: the [system](docs/diagrams/01-architecture.png), the [grant lifecycle and health rules](docs/diagrams/02-grant-lifecycle.png), the [evidence pack and citation gate](docs/diagrams/03-evidence-and-citations.png), the [MCP client to tools path](docs/diagrams/04-mcp-client-to-tools.png) and the [data model](docs/diagrams/05-data-model.png).

![How Bursar is put together](docs/diagrams/01-architecture.png)

## Install

**From a link.** Installers must be site admins. Install on Jira first, then connect Confluence.

[**Install Bursar for Jira and Confluence**](https://developer.atlassian.com/console/install/3f7f60be-2ff5-43aa-84bd-c1262c263249?signature=AYABeAyfwNi3lp7tJ5ZdDrsKpPkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBilfJ8lDHm%2F8eD3j7kAFylgAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDE9QL9FLh96JzoQCFwIBEIA7t7kPK15nQey4jrBZePjldlDapnBxEUlZJsVqE823hJ93nb88Vsg04P6crdP3VeAZcS2N8o1jCMnwJiwAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFFBmGYYD5BjLZIP5fCZ0oDAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMkqJqHPjMvVZbsuQzAgEQgDtkoMRnt2atQuM0A4cldU9HviGHXsJ8aynVSCx97HDByeOcbf5X7iD5631ltDeL7jsnbfxGOWe5ZTNmDAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEARHiA3TiCawr0XDgfbzFhpUAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwQCieB2D7EoV8HtbcCARCAO9LMqa%2BerzEd2O8ezN%2BW8WPt%2BjmOZrj0BsAoOhyBkKCZS4uvR5%2BQ74sLdzxtKRHzBTsp8HPsm9LrDAL%2FAgAAAAAMAAAQAAAAAAAAAAAAAAAAAMva2tjRQ2oa3xE75b07EZ%2F%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKjFHC7tVY6iTpEb2YWHIX%2BN8wCO8MqrB%2B0RQpjh0VgRu4OzYp8bEDf8J%2BBqVolh25sl%2FCK6yLg%2BwDDoVxfOe4T6Ig%3D&product=jira&product=confluence)

**Tool access.** In Rovo chat, pick *Bursar Advisor*. To use the tools from an external MCP client, a site admin enables them under Connected apps in Atlassian Administration.

## Quickstart for developers

Requires Node.js 24 (`.nvmrc`) and an Atlassian account.

```bash
npm ci && npm ci --prefix frontend
npm run check                          # format, lint, types, tests, frontend build, forge lint
npx forge login                        # Atlassian email + scoped API token
npm run build:frontend
npx forge deploy -e development
npx forge install -e development --site <site>.atlassian.net --product jira
npx forge install -e development --site <site>.atlassian.net --product confluence
npx forge tunnel                       # live development
```

Settings are Forge environment variables with safe defaults; see [docs/CONFIGURATION.md](docs/CONFIGURATION.md).

## Screenshots

**Grant overview.** The grant list with the Folio Stack, and a grant's status, Obligation Rail and obligations.

![Bursar grant overview with an overdue grant and its obligations](docs/screenshots/grant-overview.png)

**Obligations and reporting.** Obligation status, the report period picker for the evidence pack, Teamwork Graph related context and linked Jira work.

![Bursar obligations, report section, related context and linked work](docs/screenshots/obligations-and-report.png)

## Project structure

```text
src/
  config/        constants, validated env, keys, messages
  contracts/     zod schemas shared with the frontend
  domain/        pure functions: progress, health, schedule, evidence, citations
  services/      use cases behind ports
  adapters/      jira, confluence, twg, storage (the only Forge-aware code)
  handlers/      resolvers, Rovo actions, composition root
  storage/       versioned migrations
  testing/       fakes and fixtures
frontend/src/    app shell, features, three/ scenes, design tokens
resource/agent/  Rovo agent prompt
manifest.yml     Forge modules, scopes, storage entities
```

## Documentation

| | |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | Layers, data model, flows, permissions |
| [Configuration](docs/CONFIGURATION.md) | Environment variables and defaults |
| [Deployment](docs/DEPLOYMENT.md) | Environments, release flow, CI/CD |
| [Engineering](docs/ENGINEERING.md) | Standards, testing, review checklist |
| [Design](docs/DESIGN.md) | Visual system and accessibility |
| [Tech stack](docs/TECH_STACK.md) | Platform and package choices |
| [Contributing](CONTRIBUTING.md) &middot; [Security](SECURITY.md) | How to help, how to report |

## License

MIT. See [LICENSE](LICENSE). Copyright (c) 2026 Priyanshu Jha.
