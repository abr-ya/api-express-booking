# Tasks

## 1. Testability and tooling

- [ ] 1.1 Extract Express app construction, middleware, routes and the global error handler from `index.js` into `app.js` with a default export; keep `index.js` as the listener/Mongo connection entrypoint. Verify with `node --check`, a manual `/api/products` smoke request on port 8800, and confirm response/startup behaviour is unchanged.
- [ ] 1.2 Add `vitest` and `supertest` to `devDependencies` and add `test` (`vitest run`) and `test:watch` (`vitest`) scripts; verify `npm test -- --help` or an initial empty run launches Vitest without affecting production dependencies.
- [ ] 1.3 Add `tests/setup.js` and shared helpers for test database connection, test-only `SECRET`, database-name safety assertion, per-test cleanup and `afterAll` disconnect; verify the guard rejects a non-test database name and the setup cleans only the test database.

## 2. Initial characterization suite

- [ ] 2.1 Add `tests/products.test.js` covering `GET /api/products`, authorized `POST /api/products`, missing-field `400`, current `price: 0` rejection and unauthenticated `401`; verify all cases pass with `npm test`.
- [ ] 2.2 Add `tests/auth.test.js` covering register `201` body/cookie, duplicate-free login `200` body, unknown-user `404`, wrong-password `400` and JWT payload `{ id, isAdmin }` without expiry; verify all cases pass with `npm test`.
- [ ] 2.3 Add `tests/errors.test.js` covering the global `{ success, status, message, stack }` envelope for auth failures and authentication errors, plus current unknown-route behaviour if pinned; verify all cases pass with `npm test`.

## 3. Documentation and verification

- [ ] 3.1 Update `README.md` with test database configuration (`TEST_MONGO_URI` or `booking_test` default), safety note and `npm test` / `npm run test:watch` commands; verify the documented commands work as written.
- [ ] 3.2 Run the complete suite and record commands/results in a verification note; verify `npm test` exits successfully, no data remains in the test database, and production `npm ci --omit=dev` startup path is unaffected.

## Workflow follow-up

- Archive the change and mark the backlog row `Done` through the repository's per-stage approval process.
