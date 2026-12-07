# Astraguard Frontend

[![CI](https://github.com/Astraguard/Frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/Astraguard/Frontend/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)

Dashboard, browser extension, and embeddable widgets that put Stellar trust scores in front of users — before they interact with a project, sign a transaction, or pay a merchant.

## How it fits into Astraguard

Astraguard is split across three repositories:

| Repo                                                            | What it does                                                                                                     |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [Astraguard/Contracts](https://github.com/Astraguard/Contracts) | Soroban smart contracts — on-chain registry, escrow and insurance pool                                           |
| [Astraguard/Backend](https://github.com/Astraguard/Backend)     | Indexers, trust-scoring engine and the public HTTP API (`/v1/scores`, `/v1/scan`, `/v1/registry`, `/v1/claims`)  |
| **Astraguard/Frontend** (this repo)                             | Every user touchpoint. Renders what the Backend computes — the frontend never computes trust logic or holds keys |

```
Stellar network ──► Contracts ──► Backend (indexers, scoring, API) ──► Frontend (dashboard · extension · badge · website)
```

## Overview

Astraguard surfaces trust and risk signals for the Stellar ecosystem so that users can make safer decisions before they interact with a project, sign a transaction, or shop with a merchant. This repository is the frontend layer, covering every user touchpoint from a single codebase:

- Check any Stellar project's live trust rating from a central dashboard.
- Get instant risk verdicts before signing a transaction, right in the browser.
- Shop with verified merchants backed by escrow and insurance, via embeddable widgets.

## Features

- **Trust Score Dashboard**: Browse and inspect live trust ratings for Stellar projects.
- **Browser Extension**: Instant risk verdicts inline, before signing a transaction.
- **Embeddable Widgets**: Merchants and projects display verified status backed by escrow and insurance.

## Tech Stack

Turborepo monorepo, managed with pnpm workspaces. See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full design (§1 layout, §3 extension internals, §4 package responsibilities).

| App / Package         | Technology                         | Purpose                                                                      |
| --------------------- | ---------------------------------- | ---------------------------------------------------------------------------- |
| `apps/website`        | Next.js                            | Public site — marketing, docs, methodology                                   |
| `apps/dashboard`      | Next.js + TanStack Query           | Trust score explorer, project pages, claim filing                            |
| `apps/extension`      | Vite + `@crxjs/vite-plugin`, React | Browser extension (Manifest V3) — inline verdicts                            |
| `apps/badge`          | Plain TS (tsup, IIFE)              | Embeddable merchant badge widget, framework-free                             |
| `packages/ui`         | React                              | Shared components (`ScoreRing`, `VerdictBanner`, `RiskBadge`) + brand tokens |
| `packages/api-client` | TypeScript                         | Typed client for `astraguard-backend`'s public API                           |
| `packages/config`     | —                                  | Shared ESLint + `tsconfig` presets                                           |

## Prerequisites

| Tool              | Version                                 | Notes                                                                  |
| ----------------- | --------------------------------------- | ---------------------------------------------------------------------- |
| Node.js           | **24** (see [`.nvmrc`](./.nvmrc))       | `nvm use` / `fnm use` picks it up                                      |
| pnpm              | **9.5.0** (pinned via `packageManager`) | Run `corepack enable` once and the right version is used automatically |
| Chrome / Chromium | any recent                              | Only for loading the extension                                         |

## Getting started

```sh
git clone https://github.com/Astraguard/Frontend.git
cd Frontend
corepack enable
pnpm install --frozen-lockfile
```

`pnpm install` also wires up a pre-commit hook (husky + lint-staged) that formats and lints staged files.

### Environment variables

Env files are read **per app**, from the app's own folder — not from the repo root. None of the values are secrets.

```sh
cp apps/dashboard/.env.example apps/dashboard/.env.local   # NEXT_PUBLIC_API_URL, NEXT_PUBLIC_WS_URL, NEXT_PUBLIC_STELLAR_NETWORK
cp apps/extension/.env.example apps/extension/.env.local   # VITE_API_URL
```

`apps/website` and `apps/badge` need no env vars. `next build` (dashboard) and `vite build` (extension) fail with a clear message if a required var is missing; `dev` only warns.

### Pointing at a Backend

All apps talk to [astraguard-backend](https://github.com/Astraguard/Backend)'s public API.

- **Local Backend:** follow the Backend README, then keep the defaults above (`http://localhost:4000`).
- **Hosted Backend:** set `NEXT_PUBLIC_API_URL` / `VITE_API_URL` (and `NEXT_PUBLIC_WS_URL`) to the hosted URL.
- **No Backend:** the apps still start; data views show their loading/error states. Tests never need a Backend — the API client is mocked.

## Running the apps

| App          | Command                                   | URL                   |
| ------------ | ----------------------------------------- | --------------------- |
| Everything   | `pnpm dev`                                | —                     |
| Website      | `pnpm --filter @astraguard/website dev`   | http://localhost:3000 |
| Dashboard    | `pnpm --filter @astraguard/dashboard dev` | http://localhost:3001 |
| UI Storybook | `pnpm --filter @astraguard/ui storybook`  | http://localhost:6006 |

### Browser extension (Chrome, unpacked)

```sh
pnpm --filter @astraguard/extension build   # needs apps/extension/.env.local (or VITE_API_URL exported)
```

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `apps/extension/dist`.
3. Open a Stellar dApp that uses [Freighter](https://www.freighter.app/). When it asks Freighter to sign, Astraguard shows a verdict banner first; `danger` verdicts block until you explicitly override.

For live reload, run `pnpm --filter @astraguard/extension dev` and load `apps/extension/dist` the same way. See [`ARCHITECTURE.md`](./ARCHITECTURE.md) §3 for how the page hook, content script and background worker fit together, and §5 for why the extension needs `https://*/*`.

### Embeddable badge widget

```sh
pnpm --filter @astraguard/badge build   # → apps/badge/dist/index.js (IIFE, ~2 KB)
```

Embed it on any page:

```html
<script
  src="/path/to/index.js"
  data-merchant="MERCHANT_ID"
  data-api-url="http://localhost:4000"
  data-dashboard-url="http://localhost:3001"
></script>
```

`data-merchant` is required. `data-api-url` and `data-dashboard-url` default to `https://api.astraguard.io` and `https://app.astraguard.io`. The badge fetches live status on every load (never cached) and renders nothing if the fetch fails.

## Checks

These are exactly what CI runs on every PR and on `main`:

```sh
pnpm format:check   # Prettier
pnpm lint           # ESLint, zero warnings allowed
pnpm type-check     # tsc --noEmit in every workspace
pnpm test           # Vitest (+ Testing Library / jsdom) in every workspace with source
pnpm build          # all apps, including the extension
```

Run a check for one workspace with `pnpm --filter <name> <script>`, e.g. `pnpm --filter @astraguard/ui test`.

## Project status

Early-stage / pre-release. The apps build and are covered by unit tests, but the Backend API is not yet publicly hosted and `packages/api-client` is hand-typed until the Backend publishes its OpenAPI spec. The extension is not yet on the Chrome Web Store. Expect breaking changes.

## Roadmap

- [x] Monorepo scaffold (apps, shared packages, build tooling)
- [x] Repo guardrails — pre-commit hooks (lint-staged), CI, Renovate for dependency updates
- [x] Unit tests in every workspace, run in CI
- [x] Extension icons
- [x] Browser extension — Freighter signature interception (`src/content/page-hook.ts`), verified to build correctly; **not yet manually QA'd against the live Freighter extension in a browser**
- [ ] Wire `packages/api-client` to a live `astraguard-backend` (currently hand-typed, no backend running)
- [ ] Trust score dashboard — real data, score history sparkline, WebSocket live updates
- [ ] Support additional wallets beyond Freighter (xBull, etc.)
- [ ] Embeddable merchant widgets — CDN deploy with subresource integrity

## Contributing / Drips Wave

Contributions are welcome — see [`CONTRIBUTING.md`](./CONTRIBUTING.md) for setup, conventions and the checks a PR must pass.

This repo participates in the [Stellar Wave on Drips](https://www.drips.network/wave). Issues ready for contributors are labelled `good first issue` / `help wanted` and carry acceptance criteria. **Get assigned via Drips Wave before starting work**, then open a PR that says `Closes #<issue>`.

Please read our [Code of Conduct](./CODE_OF_CONDUCT.md). Report vulnerabilities privately via [GitHub Security Advisories](https://github.com/Astraguard/Frontend/security/advisories/new) — see [`SECURITY.md`](./SECURITY.md).

Dependency updates are automated via Renovate (`renovate.json`).

## License

Licensed under the [Apache License 2.0](./LICENSE).
