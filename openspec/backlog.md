# OpenSpec Backlog

Planning index for work that has not become an OpenSpec change yet.

This file is **not** an OpenSpec artifact and is not read by the `openspec` CLI.
It answers "what is next?", while the OpenSpec folders answer "what is true now?"
and "what are we building right now?".

## Sources of truth

| Question | Source |
|---|---|
| How does the system behave today? | `openspec/specs/` |
| What changes are in flight? | `openspec/changes/` (also `openspec list`) |
| What was already built? | `openspec/changes/archive/` |
| How do I use / configure the API? | `README.md` |
| How should agents and developers work? | `AGENTS.md` |
| What is queued but not started? | this file |

If this file disagrees with `openspec list` or the specs, the OpenSpec data wins and
the backlog row must be corrected.

## Statuses

| Status | Meaning |
|---|---|
| `Proposed` | Candidate item. No active change exists yet. |
| `In Progress` | An active change directory exists for this item. |
| `Done` | The change was archived and the specs now describe the result. |
| `Dropped` | Will not be built; keep the row with a one-line reason. |

Rules:

- A row becomes `In Progress` only when `openspec/changes/<id>/` exists — not when
  the item is merely discussed.
- Exactly one active change per row. If an item needs several changes, split it
  before promotion.
- For a solo project, keep **at most one `In Progress` item at a time**.
- Mark `Done` only after the change is archived. If the archive happened but the
  row was not updated, fix the row immediately.

## IDs and naming

Prefixes:

- `feature-NNN-kebab-name` — new user-visible behavior
- `bug-NNN-kebab-name` — incorrect behavior against a published requirement
- `debt-NNN-kebab-name` — known quality, security or reliability gap without a published requirement yet
- `refactor-NNN-kebab-name` — internal change that preserves behavior
- `research-NNN-kebab-name` — investigation or spike; may produce no code
- `ops-NNN-kebab-name` — deployment, infrastructure, tooling

Rules:

- `NNN` is a zero-padded three-digit number, counted **per prefix**, starting at `001`.
- Take the lowest unused number; never reuse or renumber IDs.
- The same name is used for the OpenSpec change directory, the git branch, and the
  PR/proposal title: `feature-001-short-name`.
- Rename an item only before it is promoted.
- Keep scope to one change-sized outcome. If it cannot ship as one change, split it
  while it is still in the backlog.

## Recommended order

Working order for the planned sequence. Only the first item becomes `In Progress`
when its change directory is created; the others stay `Proposed`.

| Order | ID / action | Why this order |
|---|---|---|
| 1 | `ops-005-characterization-test-harness` | Add vitest + supertest, the separate test database, shared helpers and conventions, plus characterization tests for products, auth and the error envelope. |
| 2 | `ops-007-characterization-hotels-users-tests` | Extend the harness with characterization tests for hotels and users before upgrading dependencies. |
| 3 | `ops-008-characterization-rooms-booking-tests` | Extend characterization tests to rooms, hotel linking, deletion and booking, including the current nested `bookedDates` behavior. |
| 4 | `ops-006-dependency-baseline-refresh` | Refresh patch/minor versions inside current majors; the completed test suite verifies the upgrade. |
| 5 | `ops-004-typescript-build-pipeline` | Add the TypeScript build and make production run the built artifact; carries the `deployment/vps` spec delta. |
| 6 | `refactor-001-typescript-entrypoint` | Convert the entry point, env validation and error middleware after the build pipeline exists. |
| 7 | `refactor-002-typescript-models` | Type the four Mongoose schemas; prerequisite for every domain controller slice. |
| 8 | Publish `api/auth`, then promote `debt-001` to `bug-001-verify-token-role-guard` | Make the role-guard deviation a published requirement violation before fixing it; the TypeScript `verifyToken` conversion forces the fix. |
| 9 | `refactor-003-typescript-auth-endpoints` | Type register/login after the models and role-guard fix are in place. |
| 10 | `refactor-004-typescript-users` | Type user read/update/delete endpoints. |
| 11 | `refactor-005-typescript-hotels` | Type hotel list, filters, counters and with-rooms. |
| 12 | `refactor-006-typescript-rooms` | Type room CRUD, hotel link and booking. |
| 13 | `refactor-007-typescript-products` | Type product list and creation. |
| 14 | `refactor-008-typescript-route-barrel` | Convert the route barrel and remaining import lines after the domain slices. |
| 15 | `refactor-009-typescript-strict-cleanup` | Remove `allowJs`, enable `strict`, drop nodemon and delete leftover JavaScript; update docs. |

Other proposed rows (`debt-002`–`debt-015` and `ops-003-domain-and-tls`) remain separate standalone changes and are intentionally not part of this ordered migration path.

## Features

| ID | Status | Scope | Design reference |
|---|---|---|---|
| _(empty — add feature rows as they are planned)_ | | | |

Row template:

```md
| `feature-001-short-name` | Proposed | One change-sized outcome | `openspec/specs/...` or `README.md` section |
```

## Bugs

| ID | Status | Scope | Design reference |
|---|---|---|---|
| _(empty — add bug rows as they are confirmed)_ | | | |

Row template:

```md
| `bug-001-short-name` | Proposed | Observed wrong behavior and expected behavior | `AGENTS.md` section or issue link |
```

## Refactoring

| ID | Status | Scope | Design reference |
|---|---|---|---|
| `refactor-001-typescript-entrypoint` | Proposed | Convert the entry point, env validation and error middleware to TypeScript | `docs/typescript-migration-plan.md` |
| `refactor-002-typescript-models` | Proposed | Type the four Mongoose schemas without changing them | `docs/typescript-migration-plan.md` |
| `refactor-003-typescript-auth-endpoints` | Proposed | Type the register/login endpoints | `docs/typescript-migration-plan.md` |
| `refactor-004-typescript-users` | Proposed | Type the user read/update/delete endpoints | `docs/typescript-migration-plan.md` |
| `refactor-005-typescript-hotels` | Proposed | Type the hotel list, filters, counters and with-rooms | `docs/typescript-migration-plan.md` |
| `refactor-006-typescript-rooms` | Proposed | Type the room CRUD, hotel link and booking | `docs/typescript-migration-plan.md` |
| `refactor-007-typescript-products` | Proposed | Type the product list and creation | `docs/typescript-migration-plan.md` |
| `refactor-008-typescript-route-barrel` | Proposed | Convert the route barrel and the last remaining import lines | `docs/typescript-migration-plan.md` |
| `refactor-009-typescript-strict-cleanup` | Proposed | Remove `allowJs`, enable `strict`, drop nodemon and the leftover JavaScript | `docs/typescript-migration-plan.md` |

Row template:

```md
| `refactor-001-short-name` | Proposed | Internal change with no intended behavior change | `AGENTS.md` section or issue link |
```

A refactor must preserve the current API contracts. If it changes behavior, it is a
`feature`, `bug` or `debt` instead.

## Tech debt

Known quality, security and reliability gaps that do **not** have a published spec
requirement yet. They still need work, but the priority is a judgement call. If a
spec is later published and the code contradicts it, promote the row as `bug-`.
A debt item may change behavior, so it is not a `refactor-`.

| ID | Status | Scope | Details |
|---|---|---|---|
| `debt-001-endpoint-role-guards` | Proposed | `verifyUser`/`verifyAdmin` do not check the role; any valid token reaches admin routes | `docs/techdebt.txt` (debt-001) |
| `debt-002-registration-isadmin` | Proposed | Registration accepts `isAdmin` from the request body and grants admin access | `docs/techdebt.txt` (debt-002) |
| `debt-003-password-hash-exposure` | Proposed | User reads return the password hash; `getUsers` would expose every hash if wired | `docs/techdebt.txt` (debt-003) |
| `debt-004-user-update-password-isadmin` | Proposed | User update stores a plaintext password and allows changing `isAdmin` | `docs/techdebt.txt` (debt-004) |
| `debt-005-dead-getusers` | Proposed | Unused `getUsers` remains a latent password-hash leak | `docs/techdebt.txt` (debt-005) |
| `debt-006-booking-auth-overlap` | Proposed | Booking has no auth or overlap check and stores a nested date array | `docs/techdebt.txt` (debt-006) |
| `debt-007-hotels-min-bitwise` | Proposed | Hotel price filter uses `min \| 1`, producing wrong bounds | `docs/techdebt.txt` (debt-007) |
| `debt-008-countbycity-crash` | Proposed | Missing `cities` causes an unhandled rejection that kills the process | `docs/techdebt.txt` (debt-008) |
| `debt-009-hotel-rooms-null` | Proposed | Missing hotel in `with-rooms` returns 500 instead of 404 | `docs/techdebt.txt` (debt-009) |
| `debt-010-product-zero-price` | Proposed | Product creation rejects the valid price `0` | `docs/techdebt.txt` (debt-010) |
| `debt-011-delete-consistency` | Proposed | Hotel/room deletion can leave dangling references or double-send a response | `docs/techdebt.txt` (debt-011) |
| `debt-012-cors-cookie-auth` | Proposed | CORS is open and lacks `credentials`, breaking cross-origin cookie auth | `docs/techdebt.txt` (debt-012) |
| `debt-013-json-404` | Proposed | Unknown paths return Express HTML instead of the JSON error contract | `docs/techdebt.txt` (debt-013) |
| `debt-014-request-validation` | Proposed | Write endpoints except products accept arbitrary fields and types | `docs/techdebt.txt` (debt-014) |
| `debt-015-tests-security-baseline` | Proposed | No tests, rate limiting, helmet or JWT expiry | `docs/techdebt.txt` (debt-015) |

Row template:

```md
| `debt-001-short-name` | Proposed | One quality/security gap | `docs/techdebt.txt` (debt-001) |
```

## Research and spikes

| ID | Status | Scope | Design reference |
|---|---|---|---|
| _(empty — add research rows as questions come up)_ | | | |

Row template:

```md
| `research-001-short-name` | Proposed | Question to answer and expected deliverable | Relevant spec, README or issue |
```

`Done` for `research-` means the investigation is finished and its findings are
recorded (in a spec, ADR, issue, or follow-up change) — not that code was shipped.

## Operations

| ID | Status | Scope | Design reference |
|---|---|---|---|
| `ops-001-vps-bootstrap-and-first-deploy` | Done | Bootstrap a fresh Ubuntu 24.04 VPS and deploy the API manually with Node 22 and pm2 on its own public port (no reverse proxy) | `openspec/changes/archive/2026-12-07-ops-001-vps-bootstrap-and-first-deploy/` |
| `ops-002-github-actions-deploy` | Done | Automate the validated manual deploy through a GitHub Actions workflow and a `booking-prod` environment | `openspec/changes/archive/2026-12-20-ops-002-github-actions-deploy/` |
| `ops-003-domain-and-tls` | Proposed | Add a domain and TLS termination for the API, choosing per-app or shared-proxy exposure without changing app behavior | `README.md` |
| `ops-004-typescript-build-pipeline` | Proposed | Build with tsc, run the compiled artifact in production, update the deploy runbook and the deployment spec | `docs/typescript-migration-plan.md` |
| `ops-005-characterization-test-harness` | In Progress | Add vitest + supertest, a separate test database, shared helpers and conventions; pin products, auth and the error envelope | `openspec/changes/ops-005-characterization-test-harness/` |
| `ops-006-dependency-baseline-refresh` | Proposed | Refresh patch/minor dependencies inside current majors; keep Express 5, Mongoose 9, bcryptjs 3 and dotenv 18 as separate changes | `package.json`, `README.md` |
| `ops-007-characterization-hotels-users-tests` | Proposed | Add characterization tests for hotels (list, filters, counters, with-rooms) and users, including current behavior quirks | `docs/typescript-migration-plan.md` |
| `ops-008-characterization-rooms-booking-tests` | Proposed | Add characterization tests for rooms CRUD/linking/deletion and booking, including the nested `bookedDates` behavior | `docs/typescript-migration-plan.md` |

Row template:

```md
| `ops-001-short-name` | Proposed | Environment, deploy, monitoring or tooling outcome | `README.md` or runbook link |
```

## Promotion checklist

1. Re-read this backlog and run `openspec list` to confirm the item is not already
   in flight.
2. Confirm the lowest unused ID for its prefix and keep that exact kebab name.
3. Split the item if it is larger than one change.
4. Create the change with the OpenSpec propose workflow (`/openspec-propose` in
   OpenCode/Claude). The change directory must use the backlog ID as its name.
5. Set the row to `In Progress`.
6. Implement and verify through the normal OpenSpec flow.
7. Archive the change, then set the row to `Done`.

If the work is abandoned, set the row to `Dropped` and write the reason in the
Scope column; do not silently delete history.

## Hygiene

- Keep rows one line long. Requirements, design, and tasks belong in the change,
  not here.
- Do not restate current behavior — that is what `openspec/specs/` is for.
- Link to an existing spec, README section, AGENTS section, or issue. Do not invent
  references.
- Before each proposal, check for duplicates and merge overlapping rows.
- Never put secrets, credentials, or production hostnames with credentials here.
- A backlog row does **not** authorize a code change. Only an OpenSpec change does.
