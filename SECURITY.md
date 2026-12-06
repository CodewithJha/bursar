# Security

## Reporting a vulnerability

Please report security issues privately through GitHub: open the repository's Security tab and choose "Report a vulnerability". Do not open a public issue. You can expect an acknowledgement within a few days.

## Data handling

- All data stays in Forge storage on the customer's Atlassian site. Bursar makes no calls to outside hosts and declares no `permissions.external` entries.
- Jira, Confluence and Teamwork Graph calls run as the signed-in user (`asUser()`), so people only see what their own permissions allow.
- Award-letter text, report text, tokens and full account ids are never written to logs.
- Environment variables are never sent to the browser; the frontend receives only an allow-listed public config.
- The Custom UI uses a restrictive content security policy: no external scripts, styles, fonts or images.

## Permissions

| Scope | Why |
|---|---|
| `storage:app` | Custom Entity Store |
| `read:jira-work` | Read linked issues through bounded JQL |
| `read:page:confluence` | Read the award letter |
| `write:page:confluence` | Publish the report page |
| `read:graph:page:confluence`, `read:graph:issue:jira`, `read:graph:user:atlassian` | Teamwork Graph related context |

## Integrity of generated reports

Rovo action inputs are model-generated, so they are validated like user input and never used for authorisation. Every figure in a published report comes from computed data, and a report is rejected if a sentence with a figure has no valid issue citation.
