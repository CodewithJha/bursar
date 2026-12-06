# Engineering Standards

These rules apply to every change. They exist so the code stays scalable, maintainable, deployable and modular. Versions are in [TECH_STACK.md](TECH_STACK.md); the layer design is in [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Language and compiler

- TypeScript in strict mode everywhere (backend and frontend).
- Required `tsconfig` flags: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `isolatedModules`.
- No `any`. Use `unknown` and narrow with zod. An unavoidable escape needs a `// reason:` comment and is flagged in review.
- No non-null assertion (`!`) outside tests.
- Prefer `type` aliases and discriminated unions over class hierarchies. Use `readonly` and `as const`.
- ES modules only. Named exports only (no default exports except where a tool requires one).

## 2. Structure and modularity

- Layer order: `handlers -> services -> domain`; `services -> ports`; `adapters` implement ports. The full rule table is in ARCHITECTURE.md and is enforced by ESLint `no-restricted-imports` overrides.
- One responsibility per module. A file exports one primary thing and has one reason to change. Soft limits: 200 lines per file, 40 lines per function, 4 parameters (use an options object beyond that), cyclomatic complexity 10. Exceeding a limit needs a reason in the PR.
- `domain` is pure: no I/O, no `Date.now()`, no `Math.random()`, no environment access. Time and ids are injected (`ClockPort`, `IdPort`).
- Only `src/adapters/**` imports `@forge/api`; only `src/adapters/storage` imports `@forge/kvs`; only `src/handlers` imports `@forge/resolver`. Handlers are thin: parse input, call one service, wrap the result.
- Shared types between backend and frontend live only in `src/contracts` (zod schema plus inferred type). The frontend imports nothing else from `src`.
- Dependency injection by constructor or function argument. No module-level singletons holding state. The composition root is `src/handlers/container.ts`.
- Add a dependency only if the existing stack cannot solve the problem and the package is free, maintained and compatible with Node 24 and the Forge runtime. Record it in TECH_STACK.md in the same change.

## 3. Configuration, constants and no hard-coded values

One place for everything configurable:

| What | Where |
|---|---|
| Domain thresholds, limits, regexes, time windows, page sizes | `src/config/constants.ts` (typed, `as const`) |
| Entity names, action keys, resolver names, error codes, storage key prefixes | `src/config/keys.ts` |
| Runtime tunables (override defaults per environment) | Forge environment variables, read once in `src/config/env.ts`, validated by zod, exported as a typed `Config` |
| Design values (colour, type, spacing, motion) | CSS variables in `frontend/src/design/tokens.css` generated from [DESIGN.md](DESIGN.md); components never contain hex codes, pixel sizes outside the scale, or font names |
| Copy (UI text, error messages shown to users) | `frontend/src/copy/en.ts` and `src/config/messages.ts`; no strings inline in components or services |
| Agent prompts | `resource/agent/prompts/*.txt` (never inline in the manifest) |
| Secrets | Encrypted Forge variables; never in code, logs or the frontend |

Rules:

- No magic numbers or strings. If a literal has meaning, it gets a named constant with a comment on the unit (days, ratio, characters).
- No environment-specific values in code (site URLs, account ids, app ids other than the one in `manifest.yml`).
- Manifest keys and the code constants that reference them must match. A **manifest-consistency test** parses `manifest.yml` with `yaml` and asserts that every action key, function handler and entity name equals the constants in `src/config/keys.ts`. Add a new key in both places in the same commit or the test fails.
- Env vars are optional with safe defaults; invalid values fail fast at cold start with a clear error naming the variable. The full list is in [CONFIGURATION.md](CONFIGURATION.md).
- Env vars are not readable by the frontend. Expose an allow-listed `getPublicConfig` resolver instead.

## 4. Validation

- Validate at every boundary with zod: resolver payloads, Rovo action inputs, values read from storage, and responses from Jira, Confluence and Teamwork Graph. Parse, do not trust.
- Rovo action inputs are model-generated and may be wrong. Validate them like user input. Never use them for authorisation.
- Use `safeParse` at boundaries and convert failures to `AppError('VALIDATION_FAILED', ...)` with field paths. Return those paths to the agent so it can retry.
- Bound every external input: string length, array size, JQL length, page size. Limits come from constants.
- Escape or build, never concatenate: JQL is assembled by a small builder that quotes values; Confluence storage-format output goes through an escaping helper.

## 5. Errors and logging

- Throw typed `AppError` with a code from `keys.ts`; set `retryable` correctly. No bare `throw new Error('...')` in application code, no swallowed errors, no empty `catch`.
- Handlers translate errors to the envelope `{ ok: false, error: { code, message } }`. Messages are user-safe. Details go to the log.
- Failed integrations degrade, they do not crash: Teamwork Graph errors give a partial result with `warnings`; Jira truncation sets `truncated: true`.
- Logger: structured JSON, levels `debug|info|warn|error`, level from env, one event name per log site (for example `jira.search.page`), a correlation id per invocation. Never log letter text, report text, tokens, or full account ids. Keep volume low: free logs are 1 GB per month.
- No `console.log` in committed code (ESLint `no-console` with the logger as the only exception).

## 6. Testing

| Layer | Tool | What | Gate |
|---|---|---|---|
| Domain | Vitest | Table-driven tests for every function: boundaries (0, 1, empty, exactly-at-threshold, past due, truncated), determinism | at least 90% lines, 100% of exported functions have a test |
| Services | Vitest + in-memory fakes of ports | Use cases, error mapping, pagination, truncation | each service has happy path plus two failure paths |
| Adapters | Vitest with recorded fixtures | Request building (JQL, URLs), response parsing, retry on 429 | fixtures stored under `src/testing/fixtures`, no network |
| Contracts and config | Vitest | zod schemas accept and reject; env parsing defaults and failures; manifest-consistency | all pass |
| Frontend | Vitest + Testing Library (jsdom) | Key components and states (empty, loading, error, data) | smoke per feature |
| Accessibility | `npm run check:browser` (`scripts/browser-check.mjs`: `@axe-core/playwright` on the built frontend with a stubbed bridge, light, dark, reduced motion and no-WebGL; also checks the gzip budgets). Needs `npx playwright install chromium-headless-shell` once; not part of `npm run check` | No serious or critical violations | pass before release |
| End to end | Manual smoke test on a real site (see [DEPLOYMENT.md](DEPLOYMENT.md#smoke-test)) | Real Jira, Confluence, Rovo | before each release |

Rules: write the test with the code; fix a bug by adding a failing test first; tests do not call the network or the real clock; no snapshot tests of large objects; fixtures use fictional data only.

## 7. Style, lint and format

- Prettier decides formatting (single quotes, semicolons, trailing commas `all`, width 100). No style debates in review.
- ESLint 10 flat config with `@eslint/js` recommended, `typescript-eslint` strict-type-checked, `eslint-config-prettier`, plus project rules: `no-restricted-imports` (layers), `no-console`, `@typescript-eslint/no-explicit-any`, `@typescript-eslint/no-floating-promises`, `@typescript-eslint/explicit-module-boundary-types`, `eqeqeq`, `no-magic-numbers` (ignore `-1, 0, 1, 2` and test files; `config/constants.ts` is exempt).
- Naming: files `camelCase.ts`, React components `PascalCase.tsx`, types `PascalCase`, constants `SCREAMING_SNAKE_CASE`, booleans `isX`/`hasX`. Functions are verbs, services are nouns plus `Service`.
- Comments explain why, not what. Public functions get a one-line JSDoc stating inputs, outputs and failure modes.

## 8. Commands

| Command | Purpose |
|---|---|
| `npm run format` / `format:check` | Prettier write / check |
| `npm run lint` | ESLint, zero warnings allowed (`--max-warnings 0`) |
| `npm run typecheck` | `tsc --noEmit` for backend and frontend |
| `npm test` | Vitest (all unit tests) |
| `npm run test:coverage` | Vitest with coverage thresholds |
| `npm run build:frontend` | Vite build into `frontend/dist` |
| `npm run forge:lint` | `forge lint` |
| `npm run check` | format:check, lint, typecheck, test:coverage, build:frontend, forge:lint. **Must pass before every commit that touches code and before every deploy.** `forge:lint` needs Atlassian credentials |

## 9. Git and review workflow

- Trunk-based. `main` is always deployable. Work on short-lived branches `feat/<topic>`, `fix/<topic>`, `docs/<topic>`; squash-merge by PR. While the repo has one contributor, direct commits to `main` are allowed once `npm run check` passes; CI must stay green.
- Conventional Commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `ci:`, `perf:`. One logical change per commit, with a body when the why is not obvious. Commit after each task; never commit failing checks.
- No secrets, tokens, `.env` files, `.forge/` contents, or real customer data in commits. If a secret is committed, revoke it first, then clean history.
- Pull requests use `.github/pull_request_template.md`. Keep PRs small (under about 400 changed lines excluding lockfiles and fixtures).

### Code-review checklist (author ticks before asking, reviewer re-checks)

- [ ] Change is scoped to one purpose; no unrelated edits.
- [ ] Layer rules respected; no new import crosses a boundary in the table.
- [ ] No hard-coded values: constants in `config`, tunables in env, copy in the copy files, design values in tokens.
- [ ] Inputs validated with zod at the boundary; outputs typed; no `any`.
- [ ] Errors are `AppError` with a code; nothing swallowed; user-safe messages.
- [ ] External calls: `asUser()`, bounded, paginated, capped, retry on 429, `truncated` surfaced.
- [ ] Logs structured; no sensitive text; no `console.*`.
- [ ] Tests added or updated; bug fix has a regression test; `npm run check` is green.
- [ ] `manifest.yml` and `config/keys.ts` agree; scopes are minimal and justified in ARCHITECTURE.md.
- [ ] Storage: schema change has a migration and a `schemaVersion` bump; no entity or index deleted.
- [ ] UI: uses tokens only; keyboard reachable; AA contrast; reduced motion honoured; empty, loading and error states exist; none of the patterns DESIGN.md says to avoid.
- [ ] Performance budget respected (bundle size, query count, page size).
- [ ] Docs updated (TECH_STACK versions, ARCHITECTURE, CONFIGURATION) in the same change.
- [ ] Conventional commit messages.

## 10. Definition of done (any task)

1. Behaviour matches the issue or pull request description.
2. `npm run check` passes locally and in CI.
3. Tests cover new logic; domain logic stays at 90% or more.
4. No lint warnings, no TODO without an issue-style note in the PR.
5. Docs updated; commit made with a conventional message.
