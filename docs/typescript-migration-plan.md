# TypeScript Migration Plan

How to move the API from plain ESM JavaScript to TypeScript **incrementally**,
while the OpenSpec documentation grows alongside the code that is being
rewritten.

This document is a plan, not an OpenSpec artifact. The actual work happens as
OpenSpec changes (one change = one branch = one spec delta), following
`docs/openspec-workflow.md`.

---

## 1. Summary

| Question | Answer |
|---|---|
| Can the migration be done slice by slice? | **Yes.** 692 lines across 17 files is too small for a big bang and too interconnected for a per-file sweep. |
| Can OpenSpec documentation run in parallel? | **Yes** — but the specs describe the *contract*, not the rewrite. Migration slices are `refactor-` changes with no spec delta (`skip_specs: true`). |
| How should the code be cut into slices? | By **domain**, not by layer: one slice = one domain (model + controller + route), converted leaf-first, ordered by risk. |
| What must exist before the first slice? | A build pipeline, a deployment that runs the built artifact, and a characterization test suite. |
| How many slices? | 11 changes (~70 lines of source each on average) plus a spec track and a debt track. |

---

## 2. Why incremental, and not one big bang

A big-bang conversion is one diff over ~700 lines that mixes five different
kinds of change: file renames, type annotations, module-specifier changes,
`_doc` → `toObject()` rewrites, and compiler-driven restructuring. It cannot be
reviewed in one pass, and it cannot be rolled back partially — a broken
conversion blocks the whole API.

Incremental conversion keeps every intermediate state runnable and every
regression attributable to a single, small diff:

- each slice touches one domain and has one reviewer-sized diff;
- a slice can be abandoned by deleting one branch;
- the compiler works for you — `tsc` points at exactly the file being converted;
- the debt queue can be worked down *between* slices instead of after the fact.

The slicing rule that makes this work: **never change more than one thing at a
time.** A slice converts a domain to TypeScript *or* fixes a bug — not both,
except where the compiler forces the issue (section 8).

---

## 3. How OpenSpec fits: three tracks

The migration and the OpenSpec documentation are not two separate efforts that
happen to run at the same time. They are three tracks with explicit hand-offs.

### Track A — the contract (specs)

`openspec/specs/` currently holds one capability (`deployment/vps`) and
documents the *deployment*, not the API. The API itself is described only in
`README.md`, in prose, without scenarios.

Track A publishes one capability per domain, each with `### Requirement:` /
`#### Scenario:` blocks that state the observable contract: request shape,
response shape, status codes, ordering, side effects.

These specs are the **safety net** of the migration: a converted slice is
accepted when it still satisfies the capability that describes its domain.

Suggested capability paths (flat under an `api/` domain, matching the existing
`deployment/vps` two-level layout):

| Capability | Covers |
|---|---|
| `api/auth` | register, login, token issuance, cookie, bearer header |
| `api/users` | get / update / delete user, the `Hello from Users!` placeholder |
| `api/hotels` | list + filters, counters by city and type, `with-rooms` |
| `api/rooms` | CRUD, hotel link, booking |
| `api/products` | list, create |
| `api/errors` | the `{ success, status, message, stack }` envelope, 404 behaviour |

Naming rule: once the first capability path is published, every later one
follows the same shape. `openspec list --specs` is authoritative.

### Track B — the migration (slices)

Each slice is a `refactor-` change: **the behaviour does not change**, so
there is no spec delta and the change sets `skip_specs: true` in its
`.openspec.yaml` (the schema rejects a zero-delta change without that
marker).

Track B is a sequence of ~11 changes, section 6.

### Track C — the debt queue

`docs/techdebt.txt` and the `debt-` rows of `openspec/backlog.md` are a
separate track of behaviour-changing work. A debt item is **not** a migration
slice; it is its own change with its own spec delta, and it is promoted to
`bug-` once a published spec makes the current behaviour a violation.

### The hand-off between tracks

For each domain, in this order:

```text
1. publish/extend the domain capability spec   (Track A)
2. land the behaviour fixes the spec implies   (Track C, own changes)
3. convert the domain to TypeScript             (Track B, skip_specs: true)
```

Step 2 cannot be skipped silently: a spec that the code violates is worse than
no spec. Either the deviation is fixed before the spec is published, or the
spec explicitly excludes that aspect from its scope.

---

## 4. Preconditions — decisions to make before slice 1

These are choices, not tasks. Settle them in slice 1 and record them in
`design.md`.

### 4.1 Module system and resolution

Keep `"type": "module"` and use **NodeNext** resolution:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022"],
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": ".",
    "outDir": "dist",
    "allowJs": true,
    "checkJs": false,
    "esModuleInterop": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "strict": false,
    "noImplicitAny": false,
    "sourceMap": true
  },
  "include": [
    "index.ts", "config/**/*.ts", "controllers/**/*.ts", "models/**/*.ts",
    "routes/**/*.ts", "types/**/*.ts", "utils/**/*.ts", "**/*.js"
  ],
  "exclude": ["node_modules", "dist", "openspec", "docs"]
}
```

Two consequences that make the incremental approach possible:

- **Import specifiers never change.** A `.ts` file imports `"./foo.js"` and
  TypeScript resolves it to `foo.ts` if it exists, `foo.js` otherwise. So
  converting `controllers/hotel.js` to `.ts` touches **no import line** in any
  other file — no churn, no broken relative paths.
- **`allowJs: true` keeps the untouched files compiling** during the
  migration. It is removed in the final slice.

Verified locally before writing this plan (TypeScript 4.5.4, `module: ESNext`
/ `moduleResolution: node`): a `.ts` file importing `"./b.js"` resolves to
`b.ts`; a `.js` file importing `"./d.js"` resolves to `d.ts`; `allowJs: true`
emits both into `outDir`; the emitted tree then runs under plain `node` with no
resolution errors. The project installs TypeScript 5 and uses `NodeNext`, which
keeps the same `.js` → `.ts` substitution and additionally *requires* the `.js`
extension — which is what the codebase already uses.

`strict` starts off. The reason is practical: `strict: true` from day one
turns every untyped `req.body` and every `req.query` into an error, and the
project has no runtime validation (debt-014), so the honest type for a request
body is `unknown`. Strictness is switched on at the end, slice by slice.

### 4.2 Where the app runs from — and the deployment coupling

This is the decision with the widest blast radius, and it is **not** a
JavaScript detail.

The current production command is `pm2 start index.js`. Once any file becomes
TypeScript, plain `node` can no longer load the tree: `node index.js` imports
`./routes/index.js`, which imports `../controllers/auth.js`, which imports
`../models/User.js` — and that file is now `User.ts`. Node does not resolve
`.js` to `.ts`.

Two ways out:

| Option | Dev | Prod | Consequence |
|---|---|---|---|
| **A. Build artifact (recommended)** | `tsx watch index.ts` | `npm run build && node dist/index.js` | The deployment must build or receive `dist/`. |
| B. tsx in production | `tsx watch index.ts` | `pm2 start --interpreter tsx index.ts` | No build step, but a TS loader in production. |

Option A is the standard one and it is the only one that lets `tsc --noEmit`
be a gate. It has a price, and the price is written into a **published spec**:

> `openspec/specs/deployment/vps/spec.md` says "the application starts with
> `node index.js`" and "no development dependency is needed for startup".

Both statements become false. So slice 1 is **not** a `skip_specs: true`
refactor: it carries a `MODIFIED Requirements` delta on `deployment/vps`.

That delta has to answer a second question — *where does the build run?*

| Build location | How | Fits the published spec? |
|---|---|---|
| On the server | `npm ci` (with dev deps) → `npm run build` → `pm2 start dist/index.js` | Contradicts "no development dependency is needed for startup"; needs a delta. |
| In CI | GitHub Actions builds and publishes `dist/`; the server only runs `node dist/index.js` | Fits the spec as written — and this is exactly `ops-002-github-actions-deploy`. |

Recommendation: **build in CI**, which makes `ops-002` a prerequisite rather
than a follow-up, and leaves the server with production dependencies only.
Interim fallback while CI is not ready: build on the server and adjust the
spec delta accordingly.

Scripts after slice 1:

```json
{
  "dev": "tsx watch index.ts",
  "build": "tsc -p tsconfig.json",
  "start": "node dist/index.js",
  "typecheck": "tsc -p tsconfig.json --noEmit",
  "test": "vitest run"
}
```

### 4.3 Verification: characterization tests first

The project has no tests. For a migration whose entire promise is "nothing
changes", that is the one thing that must be fixed first: without a test
suite, "behaviour preserved" is a claim, not a fact, and every slice falls back
to a handful of `curl` calls that cannot cover 20 endpoints.

The suite must be written **before the first conversion** and must characterize
the current behaviour, warts included:

| Endpoint | What the characterization test pins down |
|---|---|
| `POST /api/auth/register` | 201, `{ details: { id, email, username }, isAdmin, token }`, cookie set |
| `POST /api/auth/login` | 200, same body; 404 unknown user; 400 wrong password |
| `GET /api/hotels` | array, `id` instead of `_id`, no `__v`, filter behaviour of `min`/`max`/`city` |
| `GET /api/hotels/countByCity` | array of numbers in the order of the input cities |
| `GET /api/hotels/countByType` | fixed order hotel/apartments/resorts/villas/cabins, `imgSrc` present |
| `GET /api/hotels/with-rooms/:id` | hotel object with `rooms` as full room documents |
| `GET /api/rooms`, `GET /api/rooms/:id` | raw documents |
| `PUT /api/rooms/booking/:id` | 200 + message, dates appended to `bookedDates` |
| `GET /api/products`, `POST /api/products` | list; 400 when a field is missing |
| `GET /api/users/:id` | raw document (the password hash is **currently** included — see 8.2) |
| any failing route | `{ success: false, status, message, stack }` |

Tooling: **vitest + supertest** (one dev dependency pair, TypeScript out of the
box). The alternative — Node's built-in `node:test` with `tsx` — avoids the
dependency but gives up watch mode and coverage reporting.

Database for the tests: **a separate database**, never the one the app writes
to. The current connection string
(`mongodb+srv://…@cluster0.4ajdzvq.mongodb.net/`) carries no path segment, so
Mongoose falls back to its default database name — the tests must point at
their own database (for example `…mongodb.net/booking_test`) and must clean up
after themselves. `mongodb-memory-server` is the alternative when writing to
the shared cluster is not acceptable.

### 4.4 The slice contract

Every migration slice follows the same rules:

1. **One domain.** Model + controller + route of one domain, nothing else.
2. **No behaviour change.** If a conversion requires a behaviour change, that
   is a separate change (section 8 lists the exceptions the compiler forces).
3. **Specifiers stay `.js`.** No import line changes, ever.
4. **Types describe reality.** A request body is typed `unknown` until
   runtime validation exists (debt-014). Types do not validate anything.
5. **The characterization suite stays green.** Same tests, before and after.
6. **`skip_specs: true`** in `.openspec.yaml`, unless the slice also changes
   behaviour — then it carries a delta.
7. **Compiler errors from untouched files** are suppressed with
   `// @ts-expect-error debt-0NN — <one line>` rather than "fixed" quietly.
   The compiler then doubles as the debt tracker.
8. **Commit per stage**, each after approval (see `docs/openspec-workflow.md`).

---

## 5. What is *not* part of the migration

Stated up front so the slices do not grow:

- runtime validation of request bodies (debt-014) — types are not validation;
- rate limiting, helmet, JWT expiry (debt-015);
- changing any response shape, status code or ordering;
- moving to a different framework, ORM or HTTP library;
- switching from Express to anything else;
- the `GET /api/users/` listing (debt-005) — dead code stays dead, or is
  deleted in its own change.

---

## 6. The slices

Ordered by dependency and by risk. Every slice is a separate branch and a
separate OpenSpec change; only one is `In Progress` at a time.

| # | Proposed ID | Scope | Files | Depends on |
|---|---|---|---|---|
| 0 | `ops-005-characterization-test-harness` | vitest + supertest, golden-master suite, separate test database | `tests/**`, `package.json` | — |
| 1 | `ops-004-typescript-build-pipeline` | tsconfig, deps, scripts, `dist/` build, `allowJs`, prod runs the built artifact, deploy runbook + `deployment/vps` spec delta | `tsconfig.json`, `package.json`, `README.md`, `docs/manual-deployment.md` | 0 |
| 2 | `refactor-001-typescript-entrypoint` | `index.ts`, `config/env.ts` (env validation), typed error middleware, `types/express.d.ts` | `index.ts`, `config/env.ts`, `types/express.d.ts` | 1 |
| 3 | `refactor-002-typescript-models` | all four schemas typed, `InferSchemaType`, `toObject()` instead of `_doc` | `models/*.ts` | 1 |
| 4 | `bug-001-verify-token-role-guard` | `verifyToken` accepts and invokes the callback; role is actually checked | `utils/verifyToken.ts`, `utils/error.ts` | 2, 3 + `api/auth` spec |
| 5 | `refactor-003-typescript-auth-endpoints` | register/login typed | `controllers/auth.ts`, `routes/auth.route.ts` | 3, 4 |
| 6 | `refactor-004-typescript-users` | user read/update/delete typed | `controllers/user.ts`, `routes/users.route.ts` | 3, 4 |
| 7 | `refactor-005-typescript-hotels` | list, filters, counters, `with-rooms` typed | `controllers/hotel.ts`, `routes/hotels.route.ts`, `controllers/constants.ts` | 3 |
| 8 | `refactor-006-typescript-rooms` | CRUD, hotel link, booking typed | `controllers/room.ts`, `routes/rooms.route.ts` | 3 |
| 9 | `refactor-007-typescript-products` | list/create typed | `controllers/product.ts`, `routes/products.route.ts` | 3 |
| 10 | `refactor-008-typescript-route-barrel` | `routes/index.ts`, last `.js` import lines | `routes/index.ts` | 5–9 |
| 11 | `refactor-009-typescript-strict-cleanup` | `allowJs` off, `strict` on, `nodemon` removed, leftover `.js` deleted, docs updated | `tsconfig.json`, `package.json`, `README.md`, `AGENTS.md` | 10 |

Slice-by-slice notes:

- **0 — tests first.** Without them, slices 2–11 have no acceptance criterion
  beyond a manual `curl`.
- **1 — the only slice with a deployment impact.** It also produces the
  `deployment/vps` spec delta. Coordinate with `ops-002` (CI deploy): if CI
  builds the artifact, this slice is where the pipeline is wired.
- **2 — the entry point.** `config/env.ts` fails fast when `MONGO_USER`,
  `MONGO_PASS` or `SECRET` is missing (README plan item 9). The error
  middleware keeps returning `stack`; turning that off in production is a
  separate change, not part of the migration.
- **3 — models.** The schemas themselves do not change: same fields, same
  defaults, same `timestamps`. Only the types are added. `Hotel.rooms` stays
  an array of room ids (strings), `Room.roomNumbers` keeps its subdocument
  shape — the manual relation is not replaced by `populate` here.
- **4 — the security fix, promoted.** `verifyToken` ignores its fourth
  argument, so `verifyUser`/`verifyAdmin` never check the role (debt-001).
  TypeScript rejects the four-argument call, so this **cannot** be carried
  over unchanged; the slice is therefore a `bug-` change, not a `refactor-`.
  Publish `api/auth` first, then the deviation is a spec violation.
- **5–9 — mechanical conversions.** The only judgement call is `_doc` →
  `toObject()`, which must not change what the response contains (the
  characterization suite is the check).
- **10 — the barrel.** Last, because it is the only file that imports every
  domain.
- **11 — strictness.** `strict: true` will surface the places where the code
  lies about reality. Each of them is either fixed here (with a spec delta)
  or suppressed with a `// @ts-expect-error debt-0NN` line. Expect three:
  `countByCity` reading `req.query.cities` (debt-008), `getUser` returning the
  password hash (debt-003), and `updateUser` writing `$set: req.body`
  (debt-004).

---

## 7. Track A — publishing the API specs

One capability per domain, published **before** that domain is converted, so
the conversion has something to be checked against.

Writing rules, from the OpenSpec schema:

- a spec is a *behaviour contract*: observable inputs, outputs, status codes,
  side effects — no function names, no framework choices, no implementation
  steps;
- one `### Requirement:` per coherent rule, each with `#### Scenario:` blocks
  in `GIVEN / WHEN / THEN` form;
- main specs live in `openspec/specs/<capability-path>/spec.md` and are
  created by archiving the change that carries the delta;
- a change that changes nothing observable sets `skip_specs: true`.

Practical order (each one is its own change, or part of the bug change that
implies it):

1. `api/errors` — the envelope every other capability refers to;
2. `api/products` — the smallest domain, good first exercise;
3. `api/auth` — needed before slice 4;
4. `api/users`, `api/hotels`, `api/rooms`.

---

## 8. Track C — the debt queue during the migration

### 8.1 The compiler forces three items into the migration

| Debt | Why it cannot wait | Where |
|---|---|---|
| debt-001 role guards | the four-argument call does not typecheck | slice 4 |
| `_doc` usage | the README plan replaces it; `toObject()` is the typed form | slices 3, 5, 6 |
| debt-008 `countByCity` crash | `req.query.cities` is possibly undefined under `strict` | slice 11 (or its own change before it) |

### 8.2 Items that must *not* be silently fixed

The migration is not the place to fix things. Two debt items are tempting to
"just fix while I am in there" and must not be:

- **debt-003 / debt-004** — the password hash in `GET /api/users/:id` and the
  plaintext password in `PUT`. The characterization suite *pins the current
  behaviour*. Fixing them inside a conversion slice changes a published
  response shape without a spec delta. They are their own changes, with their
  own deltas, and the characterization expectation is updated **in the same
  change that fixes the behaviour**.
- **debt-014** — no runtime validation. Typing `req.body` as a DTO interface
  would look like validation and would not be. Bodies are typed `unknown` until
  validation exists.

### 8.3 Items that can be picked up between slices

debt-007 (`min | 1`), debt-009 (`with-rooms` 404), debt-010 (`price: 0`),
debt-012 (CORS), debt-013 (JSON 404) — each is a small, self-contained change
that lands between two migration slices and updates its own spec.

---

## 9. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| The deploy runs `node index.js` and stops working | production outage | slice 1 changes the deploy **first**, and it carries the `deployment/vps` spec delta |
| `tsc` fails on a file nobody touched | the whole build breaks | `allowJs` + `checkJs: false` until slice 11; `skipLibCheck: true` |
| A conversion changes a response shape | silent client breakage | characterization suite + the domain spec; every slice runs both |
| The debt queue grows during the migration | the plan never finishes | the debt fixes stay separate changes; only the three forced items (8.1) move inside |
| Strict mode explodes at the end | slice 11 becomes a week of work | `strict` stays off until slice 11; `// @ts-expect-error debt-0NN` keeps the debt visible |
| Tests write into the shared database | corrupts development data | separate database name; cleanup in `afterAll` |
| The migration and the debt queue compete for one branch slot | both stall | one `In Progress` item at a time; the migration is the priority, debt items are interleaved deliberately |

---

## 10. Backlog rows to add

When the migration is approved, add these rows to `openspec/backlog.md` — one
per change, lowest unused ID per prefix, same kebab name in the directory, the
branch and the proposal title.

```md
<!-- Refactoring -->
| `refactor-001-typescript-entrypoint` | Proposed | Convert the entry point, env validation and error middleware to TypeScript | `docs/typescript-migration-plan.md` |
| `refactor-002-typescript-models` | Proposed | Type the four Mongoose schemas without changing them | `docs/typescript-migration-plan.md` |
| `refactor-003-typescript-auth-endpoints` | Proposed | Type the register/login endpoints | `docs/typescript-migration-plan.md` |
| `refactor-004-typescript-users` | Proposed | Type the user read/update/delete endpoints | `docs/typescript-migration-plan.md` |
| `refactor-005-typescript-hotels` | Proposed | Type the hotel list, filters, counters and with-rooms | `docs/typescript-migration-plan.md` |
| `refactor-006-typescript-rooms` | Proposed | Type the room CRUD, hotel link and booking | `docs/typescript-migration-plan.md` |
| `refactor-007-typescript-products` | Proposed | Type the product list and creation | `docs/typescript-migration-plan.md` |
| `refactor-008-typescript-route-barrel` | Proposed | Convert the route barrel and the last remaining import lines | `docs/typescript-migration-plan.md` |
| `refactor-009-typescript-strict-cleanup` | Proposed | Remove `allowJs`, enable `strict`, drop nodemon and the leftover JavaScript | `docs/typescript-migration-plan.md` |

<!-- Operations -->
| `ops-004-typescript-build-pipeline` | Proposed | Build with tsc, run the compiled artifact in production, update the deploy runbook and the deployment spec | `docs/typescript-migration-plan.md` |
| `ops-005-characterization-test-harness` | Proposed | Add vitest + supertest and pin the current behaviour of every endpoint before converting anything | `docs/typescript-migration-plan.md` |

<!-- Bugs (promoted from debt-001 once the api/auth spec is published) -->
| `bug-001-verify-token-role-guard` | Proposed | `verifyUser`/`verifyAdmin` never check the role because `verifyToken` ignores its callback | `docs/techdebt.txt` (debt-001) |
```

---

## 11. First three steps

1. Decide the four preconditions in section 4 (build artifact, CI or server
   build, test tooling, test database).
2. Add the backlog rows above.
3. Start with `ops-005-characterization-test-harness` — it is the only slice
   that is pure addition, and everything after it depends on it.
