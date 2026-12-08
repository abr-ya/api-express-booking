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
- `bug-NNN-kebab-name` — incorrect behavior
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

## Refactoring and tech debt

| ID | Status | Scope | Design reference |
|---|---|---|---|
| _(empty — add refactoring rows as they are planned)_ | | | |

Row template:

```md
| `refactor-001-short-name` | Proposed | Internal change with no intended behavior change | `AGENTS.md` section or issue link |
```

A refactor must preserve the current API contracts. If it changes behavior, it is a
`feature` or a `bug` instead.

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
