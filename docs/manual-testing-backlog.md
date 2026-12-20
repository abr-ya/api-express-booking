# Manual Testing Backlog

Deferred checks that happen after a change is archived or cannot be completed
before merge. Each row links back to the change that motivated it.

| ID | Change | Check | Expected result | Status |
|---|---|---|---|---|
| `manual-001-merge-ops-002-pr` | `ops-002-github-actions-deploy` | Merge the PR into `master`, push it, and confirm `.github/workflows/deploy-production.yml` is available in GitHub Actions. | Workflow is present on `master`; the push-triggered `Deploy production` run starts and reaches the expected result. | Pending |
| `manual-002-non-master-run-guard` | `ops-002-github-actions-deploy` | Start the workflow manually from a non-`master` ref after the workflow is available on `master`. | The run is skipped/does not SSH or change the production checkout or process. | Pending |
| `manual-003-first-production-deploy` | `ops-002-github-actions-deploy` | Observe one authorized production deployment and verify the host SHA equals the run SHA, `booking-api` is online, `http://<vps-ip>:8800/api/products` returns HTTP 200 JSON, and the previous SHA is available in the run output. | Deployed SHA matches the run SHA; all checks pass; previous SHA is recorded for rollback. | Pending |
| `manual-004-rollback-commands` | `ops-002-github-actions-deploy` | Exercise the documented rollback commands against a safe revision or dry-run them without changing production. | Rollback commands are verified against the implementation and documented for future releases. | Pending |
