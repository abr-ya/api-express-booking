# Proposal

## Why

The API has no automated tests, yet the next planned changes update dependencies and migrate the codebase to TypeScript. Without a characterization suite, "behaviour preserved" would be a manual claim and regressions would be easy to miss. This change establishes the test harness and pins the first domains before those changes start.

## What Changes

- Add Vitest and Supertest as development dependencies with `test` and `test:watch` scripts.
- Extract the Express application construction from `index.js` into an exported `app.js` module so Supertest can exercise the real middleware and routes without starting a listener; `index.js` keeps the existing port, MongoDB connection and startup behaviour.
- Add a test environment that connects only to a dedicated test database, guards against cleaning a non-test database, and disconnects cleanly after the run.
- Add shared test conventions/helpers (environment setup, database reset, user/token fixtures) and an initial characterization suite for:
  - `GET/POST /api/products`;
  - `POST /api/auth/register` and `POST /api/auth/login`;
  - the global error envelope and authentication failure responses.
- Document how to configure the test database and run the suite in `README.md`.

## Capabilities

### New Capabilities

None — this change adds test tooling and pins existing behaviour without changing any API contract.

### Modified Capabilities

None — no requirement-level behaviour changes.

## Impact

- New `tests/` tree, `app.js`, and test-related `package.json` scripts/devDependencies.
- `index.js` becomes a thin startup wrapper around `app.js` with no external behaviour change.
- `README.md` documents the test database requirement and commands.
- No API routes, response shapes, database schemas, ports, production processes or deployment commands change.
