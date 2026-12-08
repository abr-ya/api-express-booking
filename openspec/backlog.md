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
| _(empty — add refactoring rows as they are planned)_ | | | |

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
| `ops-002-github-actions-deploy` | Proposed | Automate the validated manual deploy through a GitHub Actions workflow and a `booking-prod` environment | `.github/workflows/`, `AGENTS.md` |
| `ops-003-domain-and-tls` | Proposed | Add a domain and TLS termination for the API, choosing per-app or shared-proxy exposure without changing app behavior | `README.md` |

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
