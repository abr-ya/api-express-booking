# Tasks

## 1. Testability and tooling

- [x] 1.1 Extract Express app construction, middleware, routes and the global error handler from `index.js` into `app.js` with a default export; keep `index.js` as the listener/Mongo connection entrypoint. Verify with `node --check`, a manual `/api/products` smoke request on port 8800, and confirm response/startup behaviour is unchanged.
- [x] 1.2 Add `vitest` and `supertest` to `devDependencies` and add `test` (`vitest run`) and `test:watch` (`vitest`) scripts; verify `npm test -- --help` or an initial empty run launches Vitest without affecting production dependencies.
- [x] 1.3 Add `tests/setup.js` and shared helpers for test database connection, test-only `SECRET`, database-name safety assertion, per-test cleanup and `afterAll` disconnect; verify the guard rejects a non-test database name and the setup cleans only the test database.

## 2. Initial characterization suite

- [x] 2.1 Add `tests/products.test.js` covering `GET /api/products`, authorized `POST /api/products`, missing-field `400`, current `price: 0` rejection and unauthenticated `401`; verify all cases pass with `npm test`.
- [x] 2.2 Add `tests/auth.test.js` covering register `201` body/cookie, duplicate-free login `200` body, unknown-user `404`, wrong-password `400` and JWT payload `{ id, isAdmin }` without expiry; verify all cases pass with `npm test`.
- [x] 2.3 Add `tests/errors.test.js` covering the global `{ success, status, message, stack }` envelope for auth failures and authentication errors, plus current unknown-route behaviour if pinned; verify all cases pass with `npm test`.

## 3. Documentation and verification

- [x] 3.1 Update `README.md` with test database configuration (`TEST_MONGO_URI` or `booking_test` default), safety note and `npm test` / `npm run test:watch` commands; verify the documented commands work as written.
- [x] 3.2 Run the complete suite and record commands/results in a verification note; verify `npm test` exits successfully, no data remains in the test database, and production `npm ci --omit=dev` startup path is unaffected.

## Workflow follow-up

- Archive the change and mark the backlog row `Done` through the repository's per-stage approval process.

## Verification notes

- `node --check app.js && node --check index.js` — passed.
- Manual startup smoke after extracting `app.js`: `node index.js` listened on port 8800 and `GET /api/products` returned HTTP 200 JSON (3 items); port/startup behaviour unchanged.
- `npm test` — `Test Files 3 passed (3)`, `Tests 15 passed (15)` (Vitest 5.1.2); suite runs against `booking_test`.
- `npm run test:watch -- --help` — launched `vitest/5.1.2` successfully.
- Test database guard — `assertTestDatabaseName` rejected `booking`, `production`, empty and undefined names and accepted `booking_test`.
- Post-run test database check — `database=booking_test`, `collections=4`, `documents=0`.
- Production-path check in a disposable copy: `npm ci --omit=dev` installed without `vitest`, `express` present, `node index.js` served `GET /api/products` HTTP 200 JSON (3 items); temporary directory removed.
