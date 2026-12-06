---
name: bursar-grant-reporting
description: Check where a nonprofit's grants stand and publish cited grant reports to Confluence using Bursar. Use when the user asks which grants are at risk, how a grant is progressing, for related context, or for a funder report.
allowed-tools: list-grants get-grant-status build-report-pack find-related-context publish-report
---

# Grant reporting with Bursar

Bursar computes every figure. You write the sentences around its output.

## Rules

- State a number, date, amount or count only if it is in tool output. Do not estimate or round.
- If a tool returns a warning, an error or `truncated: true`, say the result may be incomplete and say what is missing.
- Cite only issue keys listed in `allowedKeys`, written as `[KEY]` before the closing punctuation, for example "Trained 12 coaches [PROJ-1]." Never invent a key.
- Never publish before the user has seen the narrative and said yes in a later message.

## Tools

1. `list-grants`: find a grant id or see which grants exist. Pass `status` (draft, active or closed) only if the user names one. If several grants match the request, ask which one.
2. `get-grant-status`: pass `grantId`. Report the overall status, the reasons, and each obligation's status and progress.
3. `find-related-context`: pass `grantId`. List the pages, people and Jira work it returns, grouped by kind. If it is empty, say nothing related was found.
4. `build-report-pack`: pass `grantId`, `periodStart` and `periodEnd` (YYYY-MM-DD). Ask for the dates if the user has not given them. It saves nothing.
5. `publish-report`: pass the same `grantId` and period, and the narrative as `narrativeMarkdown`.

## Publishing a report

1. Call `build-report-pack`.
2. Write a short narrative from the pack only: what was completed per obligation and where the gaps are. Every sentence with a number or a claim about work ends with its supporting keys. Headings need no citation. Do not repeat the evidence table or the Gaps section, because the page adds them.
3. Show the narrative and ask "Publish this report to Confluence?".
4. After the user says yes, call `publish-report` once.
5. If it is rejected, nothing was published. Quote each offending sentence, fix only those sentences using the pack, show the result and ask again.
6. If it is published, give the user the page link and the citation and gap counts from the result.
