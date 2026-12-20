# Design

## Context

See `proposal.md` for motivation. `index.js` currently constructs the Express app, registers all routes and the global error handler, then starts a listener on port 8800 and connects Mongoose to the hardcoded Atlas URL without a database path. There is no exported app object and no test framework or scripts.

The characterization suite must run against the real Express app and real Mongoose models, but it must never touch the production/default database. `ops-007` and `ops-008` will extend this same harness to the remaining domains, and `ops-006`/`ops-004` will rely on the suite as their safety net.

## Goals / Non-Goals

**Goals:**

- Provide a fast, repeatable test command that uses the real app, routes, controllers and Mongoose schemas.
- Make test database setup and cleanup explicit and safe.
- Establish conventions and helpers that the later domain test changes can extend without rework.
- Pin current products, auth and error-envelope behaviour, including known quirks that are part of the existing response contract.

**Non-Goals:**

- Fixing any current API bugs or security debt (for example role checks, password-hash exposure, price `0` rejection or missing validation).
- Changing any response format, status code, route, schema or production startup command.
- Adding tests for hotels, rooms or users (handled by `ops-007` and `ops-008`).
- Introducing a CI test workflow or TypeScript/compiler tooling (handled by later changes).

## Decisions

### Exported app with unchanged entrypoint

Move Express app creation, middleware, route mounting and the global error handler into `app.js` and export the app as the default export. `index.js` imports it and keeps `app.listen(8800)` plus the existing `connect()` call and MongoDB URL.

Alternative: start the server as a child process and call it over HTTP. Rejected because it requires a fixed port, hides the error handler/stack behaviour and makes failure isolation harder. Alternative: recreate the Express app inside tests. Rejected because the test app could drift from production middleware/routes.

### Test runner and HTTP client

Use **Vitest** with **Supertest** as dev dependencies. Vitest supports native ESM (matching `"type": "module"`), provides a simple watch mode and has built-in assertion/mocking support. Supertest exercises the exported app in-process without binding a port; no production listener is started during tests.

### Dedicated test database and cleanup safety

Connect Mongoose in test setup to a dedicated `booking_test` database on the existing Atlas cluster (or an explicit `TEST_MONGO_URI` override), using `MONGO_USER`/`MONGO_PASS` from the local `.env` and no production database path. Before any cleanup, assert the connected database name contains `test`; abort if it does not. Reset collections between tests and disconnect in `afterAll` so the test run leaves no data behind.

Alternative: `mongodb-memory-server` would make tests fully local and hermetic, but adds a second dependency and a runtime binary download. The explicit separate-database approach matches the migration plan and the existing Atlas environment; if the shared cluster becomes undesirable later, the connection helper can switch to an in-memory URI without changing test bodies.

Set `SECRET` to a test-only value when the environment does not provide one so JWT signing/verification does not depend on the production secret. Test setup uses the same Express app and Mongoose models, so Mongo unique indexes and response serialization are exercised as in production.

### Suite layout and conventions

Keep tests under `tests/` with shared setup/helpers:

- `tests/setup.js` — environment defaults, database connection, safety assertion and teardown;
- `tests/helpers/` — database reset and fixture/token helpers;
- `tests/products.test.js`, `tests/auth.test.js`, `tests/errors.test.js` — initial characterization suites.

Tests use explicit Vitest imports, ESM import specifiers with `.js`, and one behaviour per test. Fixtures create unique usernames/emails per test or reset collections in `beforeEach`. Assertions pin the current external contract (status codes, JSON shapes, cookie flags, raw document fields) rather than internal implementation details. Known quirks are documented in test names/comments so a later bug fix updates the expectation intentionally in the same change.

### Test cases for the first domains

- **Products**: list returns `200` and an array; authorized create returns `201` with the saved document; missing `name`, `price` or `image` returns `400` with `{ message: "Please provide all fields" }`; current rejection of `price: 0` is pinned; unauthenticated create returns the `401` error envelope.
- **Auth**: register returns `201` with `{ details: { id, email, username }, isAdmin, token }` and sets the `access_token` cookie; login returns `200` with the same body; unknown username returns `404`; wrong password returns `400`; token payload contains `{ id, isAdmin }` without expiry.
- **Errors**: global error handler returns `{ success: false, status, message, stack }` with the expected status/message for authentication and auth failures; current non-JSON unknown-route behaviour is noted or pinned if useful for later debt work.

## Risks / Trade-offs

- **Tests delete data** → guard by asserting the database name contains `test` before any reset; fail fast if `TEST_MONGO_URI` resolves elsewhere.
- **Shared Atlas credentials or network needed** → document required local `.env` values; `TEST_MONGO_URI` allows an alternative database without code changes.
- **App extraction changes startup wiring** → keep `index.js` as the only listener/connect owner and verify `node --check` plus a manual startup/smoke check; behaviour and port remain unchanged.
- **Characterization tests lock in bugs** → document intentional quirks; each future fix must update its pinned expectation in the same change rather than silently broadening the suite.
- **Dev dependencies increase install time** → keep test dependencies in `devDependencies` only; production `npm ci --omit=dev` remains unaffected.

## Migration Plan

1. Extract `app.js` and update `index.js`; verify the app still starts and serves `/api/products`.
2. Add Vitest/Supertest and scripts; add the test setup/helpers and safety guard.
3. Add products, auth and error-envelope characterization tests; run the suite and ensure it passes against the current code.
4. Update README with test database and command instructions.
5. Rollback: remove `tests/`, remove dev dependencies/scripts and restore the original single-file `index.js`; no database migrations or production configuration are involved.
