# Contributing

Thanks for helping improve Bursar.

## Set up

```bash
nvm use                                   # Node 24
npm ci && npm ci --prefix frontend
npm run check                             # format, lint, types, tests, build, forge lint
```

`forge lint` needs Atlassian credentials (`npx forge login`, or `FORGE_EMAIL` and `FORGE_API_TOKEN`). Run the rest with `npm run format:check && npm run lint && npm run typecheck && npm run test`.

## Workflow

- Branch from `main` using `feat/<topic>`, `fix/<topic>` or `docs/<topic>`, and keep pull requests small and focused.
- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`.
- Add or update tests with every change. A bug fix starts with a failing test.
- Follow the layer rules and standards in [docs/ENGINEERING.md](docs/ENGINEERING.md). ESLint enforces the import boundaries.
- Keep literals out of code: thresholds in `src/config`, tunables in environment variables, copy in the copy files, design values in tokens.
- Never commit secrets, `.forge/` contents or real customer data.
