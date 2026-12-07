# Contributing

Thanks for helping make Stellar safer. This guide covers how to pick up work, set up the repo, and get a PR merged. By participating you agree to our [Code of Conduct](./CODE_OF_CONDUCT.md).

## Picking up an issue (Drips Wave)

1. Find an open issue labelled `good first issue` or `help wanted`. Each one lists its scope, files involved and acceptance criteria.
2. **Get assigned via [Drips Wave](https://www.drips.network/wave) before you start.** Unassigned PRs for Wave issues may be closed so that two people don't do the same work.
3. One issue per PR. If you find something out of scope, open a new issue instead of widening the PR.
4. Questions about scope? Ask on the issue before writing code.

Security vulnerabilities must **not** go in public issues — see [`SECURITY.md`](./SECURITY.md).

## Setup

Requires Node 24 (see `.nvmrc`) and pnpm 9.5.0 (pinned via `packageManager`; `corepack enable` picks it up).

```sh
corepack enable
pnpm install --frozen-lockfile
cp apps/dashboard/.env.example apps/dashboard/.env.local
cp apps/extension/.env.example apps/extension/.env.local
pnpm dev
```

See the [README](./README.md#running-the-apps) for running each app, loading the extension in Chrome, and embedding the badge.

## Working in a single workspace

Every app/package can be targeted with `pnpm --filter`:

```sh
pnpm --filter @astraguard/dashboard dev
pnpm --filter @astraguard/ui test
pnpm --filter @astraguard/extension build
pnpm --filter @astraguard/api-client lint
```

Workspace names: `@astraguard/website`, `@astraguard/dashboard`, `@astraguard/extension`, `@astraguard/badge`, `@astraguard/ui`, `@astraguard/api-client`, `@astraguard/config`.

To add a dependency to one workspace: `pnpm --filter @astraguard/<name> add <pkg>`. Commit the updated `pnpm-lock.yaml`; CI installs with `--frozen-lockfile` and fails if it's out of date. Shared versions (React, Next, TypeScript, ESLint, Vitest, Testing Library) live in the `catalog:` in `pnpm-workspace.yaml`.

## Required local checks

Run all of these before pushing — they're exactly what CI runs, and a PR can't merge unless they pass:

```sh
pnpm format:check   # fix with: pnpm format
pnpm lint
pnpm type-check
pnpm test
pnpm build
```

The pre-commit hook (lint-staged) only checks staged files, so run the full commands above too.

Not accepted as fixes for a failing check: skipping or deleting tests, blanket `eslint-disable`, `@ts-ignore` / `any` to silence types, or loosening lint rules. A single targeted disable is OK only with a comment explaining why.

## Tests

- Tests use [Vitest](https://vitest.dev/); UI tests use [Testing Library](https://testing-library.com/docs/react-testing-library/intro/) with jsdom.
- Location: next to the code in `src/**/*.test.ts(x)` (packages, extension, badge) or in `test/` (Next.js apps, to keep them out of `app/`).
- **Every bug fix needs a test that fails without the fix. Every feature needs tests for its behaviour**, including loading/error states for UI.
- Tests must not need a running Backend, network access or secrets. Mock the API client (`vi.mock("../lib/api", ...)`) or stub `fetch`; see `apps/extension/src/test/chrome.ts` for the `chrome.*` mock.
- Prefer queries by role/label (`getByRole`, `getByLabelText`) — they double as accessibility checks.

## Opening a PR

- Branch from `main`; keep the PR focused on one issue.
- Fill in the PR template, and include **`Closes #<issue>`** in the description so the issue closes on merge.
- Include before/after screenshots for any visual change.
- Conventional-style commit messages are preferred (`fix(extension): ...`, `feat(dashboard): ...`, `docs: ...`).
- Keep the PR up to date with `main` and make sure CI is green.

## Review

Maintainers aim to give a first review **within 3 business days** of a PR going green. Address review comments with new commits (don't force-push during review), then re-request review. PRs inactive for 14 days after changes were requested may be closed or reassigned.

## Conventions

- One app/package per concern — see `ARCHITECTURE.md` §4 for the intended shape of `apps/*` and `packages/*`. Don't add cross-app imports; share code through `packages/*` instead.
- `packages/api-client` is hand-written scaffolding until `astraguard-backend` publishes `openapi.yaml`. If you're adding a route, add it there with the same shape as the existing methods, not ad-hoc `fetch()` calls in app code.
- `apps/badge` must stay dependency-free (no React, no `packages/ui`) — it ships to arbitrary third-party merchant sites and every KB matters.
- Extension changes that touch `src/content/page-hook.ts` run in the page's own JS context (`world: "MAIN"`), not the extension's isolated world — see the comment at the top of that file before changing it.
