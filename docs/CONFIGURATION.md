# Configuration

All tunables are optional Forge environment variables. Defaults live in `src/config/constants.ts`; this table mirrors them. Values are read once in `src/config/env.ts` and validated with zod. An invalid value stops the function with an error that names the variable. The frontend never sees these values; it receives only the allow-listed `getPublicConfig` result (`featureTwg`, `reportLeadDays`).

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

## Setting values

Setting values (per environment; they apply after the next deploy to that environment):

```bash
forge variables set BURSAR_LOG_LEVEL debug                       # development
forge variables set --environment staging BURSAR_LOG_LEVEL info
forge variables set --environment production BURSAR_LOG_LEVEL warn
forge variables list --environment production
# secrets (none are needed today): forge variables set --encrypt --read-secret-value NAME < value-on-stdin
```

With `forge tunnel`, prefix the shell variable: `export FORGE_USER_VAR_BURSAR_LOG_LEVEL=debug`. Encrypted values reach the app as clear text, so never print them. Environment variables are not available to the frontend.
