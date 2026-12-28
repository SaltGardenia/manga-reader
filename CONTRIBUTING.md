# Contributing to Manga Reader

Thanks for helping. Most changes can be developed and checked without a Google
Drive library, Neon database, OAuth client, or any account. Once dependencies
are installed, the default checks run offline against fixtures and mocked HTTP.
Installing dependencies itself needs the package registry, or a warm pnpm store.

Source code and the two demo pages are MIT-licensed. Never send private manga,
translations, covers, credentials, or user data in an issue, pull request, test
fixture, or log.

## Requirements

- **Node.js 24** — the version used by CI.
- **pnpm 12.30.1** — pinned by `packageManager` in `package.json`. Run
  `corepack enable`, or install that exact version with
  `npm install --global pnpm@12.30.1`.
- Git.
- Optional: Docker with PostgreSQL 16+ and a `psql` client for the PostgreSQL
  catalog integration suite; no database is needed for the default checks.

Install dependencies from the lockfile:

```bash
pnpm install --frozen-lockfile
```

`pnpm dev` starts the app at http://localhost:3000. The dev server compiles the
app, and `src/app/layout.tsx` declares a `next/font/google` font, so the first
compile can fetch that font over the network. Without Drive configured, the home
page shows a setup message; you do not need Drive to run tests or work on the UI.

## Default offline checks

Run these before opening a pull request:

```bash
pnpm test
pnpm lint
pnpm exec next typegen
pnpm exec tsc --noEmit
pnpm verify:formal
```

- `pnpm test` runs the repository verification scripts and the `node:test`
  suites: crawler adapters (with injected fake HTTP transport), languages,
  titles, index/catalog, upload, auth redirects, image proxy, chapter
  navigation, transfer, cover rendering, and the demo-safe fixtures under
  `tests/`. With `TEST_TRUYENVN_LIVE` unset it makes no provider calls and
  needs no credentials.
- `pnpm lint` runs ESLint.
- `pnpm exec next typegen` generates the route/`PageProps`/`LayoutProps` types
  that `next dev` and `next build` normally create. Run it once on a fresh
  checkout before standalone `tsc`; otherwise TypeScript cannot find those
  generated names.
- `pnpm exec tsc --noEmit` type-checks the project. `pnpm typecheck:native`
  runs the native TypeScript compiler when you want the CI variant as well.
- `pnpm verify:formal` runs the finite-state checks for the one-time transfer
  authorization protocol and the browser launch fallback, plus the TypeScript
  loader check. Specifications and assumptions:
  [transfer.spec.md](verification/formal/transfer.spec.md) and
  [launch.spec.md](verification/formal/launch.spec.md).

To run one test file while iterating:

```bash
node --test tests/cover.test.mjs
pnpm test:crawlers
```

`pnpm test:crawlers` is the crawler adapter subset of `pnpm test`; except for
the opt-in live sample below, its tests also use mocked responses, not live
sites.

### Optional live crawler sample

`tests/truyenvn.test.mjs` contains one smoke test, "TruyenVN live sample
including image download". It is skipped by default, including in CI, and runs
only when `TEST_TRUYENVN_LIVE` is set:

```bash
TEST_TRUYENVN_LIVE=1 pnpm test:crawlers
```

That test makes real HTTP requests to `truyenvn.my` and downloads a public
image; it does not use an account, Drive, or credentials. Run it only when you
intend a real provider call. Do not add live tests for private libraries or
point any test at a production service.

## Optional checks

These are useful but not required for a focused pull request. Their test inputs
are synthetic and local, but `pnpm test:production` runs a real `next build`,
which can fetch the Google font declared in `src/app/layout.tsx`. Run optional
builds from a clean, unconfigured checkout without real or inherited provider
credentials.

| Command | What it needs | What it checks |
| --- | --- | --- |
| `pnpm test:production` | Local Next.js build (may fetch the Google font); no Drive/Neon credentials | Production page rendering and query-selected chapter languages on a local server |
| `pnpm test:catalog:neon-http` | Nothing beyond installed dependencies; intercepted HTTP | Neon HTTP contract: SQL, bind order, JSON decoding, CAS and timeout handling |
| `pnpm test:catalog:postgres` | Disposable PostgreSQL 16+ and `psql` (see [catalog experiment](experiments/catalog/README.md)) | Real PostgreSQL casts, isolation, competing writers and rollback |

The PostgreSQL suite ignores `DATABASE_URL` and inherited PostgreSQL settings;
use the throwaway Docker container documented in the catalog experiment README.
Apart from the opt-in TruyenVN sample, no package script calls a live crawler,
Drive, or Neon endpoint.

### Optional manual demo with Drive

To click through uploads and reading, follow the [demo guide](examples/demo/README.md):
use your own OAuth client and a test Drive root folder you are allowed to manage,
then upload the two fictional PNG pages into a fictional title. Keep those
settings in `.env.local`; the file is ignored by Git. Do not reuse production
OAuth clients, tokens, folders, or libraries.

### Optional authorized Neon smoke test

The catalog experiment README documents an opt-in smoke test against a
disposable, non-production Neon branch using `CATALOG_NEON_TEST_URL`. Run it only
with explicit authorization and synthetic data. It is not part of CI or
`pnpm test`.

## Privacy and production boundaries

Do not include any of the following in commits, tests, issues, pull requests, or
shared logs:

- private manga, chapter images, translations, or covers;
- Google OAuth client secrets, refresh tokens, `AUTH_SECRET`, or signed-in
  account details;
- `DATABASE_URL`, Neon credentials, or PostgreSQL dumps;
- user records, reading progress, `ADMIN_EMAIL` values, or real Drive folder and
  file IDs;
- calls to real providers, production deployments, or production access. The
  single opt-in TruyenVN sample is the documented exception; do not add more
  live calls.

Use invented titles, synthetic IDs, `.invalid` hostnames, and the existing
`tests/load-ts.mjs` plus fake-transport patterns. Do not weaken a test to call a
real service.

See [publication boundaries](docs/open-source-readiness.md) for the asset and
data scope.

## Pull requests

- Keep each pull request focused; documentation-only changes are welcome.
- Link the issue it addresses and say which commands you ran.
- Run the default offline checks above and include any failures or checks you
  could not run.
- For documentation-only changes, do not change app code, CI, dependencies, or
  settings in the same pull request.
