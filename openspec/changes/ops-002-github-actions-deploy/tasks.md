# Tasks

## 1. Release script

- [x] 1.1 Add a remote deployment script for the existing checkout that validates a 40-character target SHA, service user, path, clean tracked tree, Node 22 and required commands; verify invalid inputs and dirty-checkout cases exit before mutation.
- [x] 1.2 Fetch `origin master`, reject a stale SHA, record previous and target SHAs, check out the exact target and run `npm ci --omit=dev` plus `pm2 reload booking-api --update-env`; verify with a disposable git checkout and command stubs that the requested SHA is used and a stale run leaves files unchanged.
- [x] 1.3 Add bounded local `/api/products` JSON and pm2-online checks to the script; verify success and failure paths with controlled command responses, including failure exit status and previous-SHA output.

## 2. GitHub Actions entry point

- [x] 2.1 Add a workflow for `master` push and `workflow_dispatch`, guarded to `master`, serialized for `booking-prod`, using a pinned checkout action and protected environment secrets for strict SSH host-key checking; verify event/ref cases and workflow syntax with `actionlint` or an equivalent validator.
- [x] 2.2 Pass the triggering SHA to the remote script over SSH, require a public `/api/products` HTTP 200 JSON response, and report previous/target SHAs without runtime secrets; verify the workflow command path and a failing public check in a controlled dry run.
- [x] 2.3 Update the README production section with `booking-prod` secret names, verified host-key setup, trigger behavior, SHA reporting and exact manual rollback commands; verify the documented commands against the implementation and current VPS layout.

## 3. Production acceptance

- [ ] 3.1 Configure `booking-prod` with the VPS SSH inputs and verify the names and protection settings match the workflow.
- [ ] 3.2 After the workflow is available on `master`, verify a guarded manual run on a non-`master` ref cannot deploy; record the observed run result in this file's verification notes.
- [ ] 3.3 Run one authorized deployment and verify the host SHA equals the run SHA, `booking-api` is online, the public products endpoint returns HTTP 200 JSON, and the previous SHA is available for rollback. Record commands and results in this file's verification notes.
- [ ] 3.4 Exercise the documented rollback commands against a safe revision or dry-run them without changing production; record the result and any deferred checks in the manual testing backlog.

## Workflow follow-up

- Validate the completed change, archive it, and mark the backlog row `Done` through the repository's per-stage approval process.

## Verification notes

### Stage 1 — release script (2026-12-20)

- `bash -n scripts/deploy-remote.sh` — passed.
- Disposable local bare origin + two commits + command stubs (`node`, `npm`, `pm2`, `curl`) exercised:
  - invalid SHA, wrong service user, dirty tracked tree, and wrong Node major rejected before mutation;
  - stale SHA exited without changing `HEAD`, files, or calling install/reload commands;
  - valid head checked out the exact SHA detached, preserved ignored `.env`, ran `npm ci --omit=dev` and `pm2 reload booking-api --update-env` in order, and passed the local pm2/curl JSON check;
  - failing curl smoke and failing npm install exited nonzero and printed the previous SHA.
- Test harness was temporary (under `/tmp/opencode`); the repository still has no test framework.

### Stage 2 — workflow and README (2026-12-20)

- `actionlint v1.7.12 .github/workflows/deploy-production.yml` — passed (no findings).
- YAML parsed successfully; each workflow `run` block passed `bash -n`.
- Controlled public smoke dry run: local HTTP server returned HTTP 200 JSON on `/api/products` (step passed); unavailable endpoint made the step exit nonzero.
- Read-only SSH check as `deploy@<vps-ip>` confirmed `/var/www/api-express-booking`, clean tracked tree, branch `ops-001-vps-bootstrap-and-first-deploy` at `1f5ccac`, Node `v22.23.5`, and pm2 process `booking-api` online.
- Production acceptance (tasks 3.1–3.4) remains pending GitHub `booking-prod` environment setup and an authorized workflow run on `master`.
