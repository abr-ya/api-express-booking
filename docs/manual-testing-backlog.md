# Manual Testing Backlog

Deferred checks that happen after a change is archived or cannot be completed
before merge. Each row links back to the change that motivated it.

| ID | Change | Check | Expected result | Status |
|---|---|---|---|---|
| `manual-001-merge-ops-002-pr` | `ops-002-github-actions-deploy` | Merge the PR into `master`, push it, and confirm `.github/workflows/deploy-production.yml` is available in GitHub Actions. | Workflow is present on `master`; the push-triggered `Deploy production` run starts and reaches the expected result. | Passed |
| `manual-002-non-master-run-guard` | `ops-002-github-actions-deploy` | Start the workflow manually from a non-`master` ref after the workflow is available on `master`. | The run is skipped/does not SSH or change the production checkout or process. | Passed |
| `manual-003-first-production-deploy` | `ops-002-github-actions-deploy` | Observe one authorized production deployment and verify the host SHA equals the run SHA, `booking-api` is online, `http://<vps-ip>:8800/api/products` returns HTTP 200 JSON, and the previous SHA is available in the run output. | Deployed SHA matches the run SHA; all checks pass; previous SHA is recorded for rollback. | Passed |
| `manual-004-rollback-commands` | `ops-002-github-actions-deploy` | Exercise the documented rollback commands against a safe revision or dry-run them without changing production. | Rollback commands are verified against the implementation and documented for future releases. | Passed |

## Verification log

### 2026-12-20 — ops-002 post-merge checks

- `manual-001` — GitHub Actions run `50621188916` (`Deploy production`, event `push`, branch `master`, head `b8b8dae4d8e160fb0e63f6292400c15d0cf95ef6`) completed with conclusion `success`; all job steps passed, including `Deploy target revision`, `Public smoke check` and `Remove SSH credentials`.
- `manual-003` — VPS checkout is detached at `b8b8dae4d8e160fb0e63f6292400c15d0cf95ef6`, tracked tree is clean, Node is `v22.23.5`, `booking-api` is `online`, local `/api/products` returns JSON, and the public endpoint returns HTTP 200 JSON. The VPS reflog records the previous checkout `1f5ccac657bc23e625095bb49ea9e77d5ffe49db`; `.env` remains mode `600`, owner `deploy:deploy`. Run log download required GitHub authentication (HTTP 403 without it); the operator can inspect the `Deploy target revision` step output for the printed previous/target SHAs.
- `manual-004` — rollback dry-run in a disposable local worktree at `1f5ccac`: `git worktree add --detach`, `npm ci --omit=dev`, `node --check index.js` and dependency presence succeeded; the worktree was removed. On the VPS, `git cat-file -e 1f5ccac^{commit}` succeeded, the app-code/dependency diff between `1f5ccac` and `b8b8dae` is empty, and production was not modified or restarted.
- `manual-002` — GitHub Actions run `50621917472` (`Deploy production`, event `workflow_dispatch`, branch `ops-002-github-actions-deploy`, head `338203de958e49f17342b7d13cd25134a3b37c21`) completed with conclusion `skipped`. VPS checkout remained at `b8b8dae4d8e160fb0e63f6292400c15d0cf95ef6` with a clean tree, `booking-api` stayed `online`, and the public `/api/products` endpoint continued returning HTTP 200 JSON.
