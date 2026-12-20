# Design

## Context

See `proposal.md` for motivation and the `deployment/vps` delta for behavior. The VPS already runs Node 22 and `booking-api` under `deploy` from `/var/www/api-express-booking`; `.env` stays on that host. `README.md` documents `npm ci --omit=dev`, pm2 reload, smoke check and manual rollback. The checkout still points at the earlier `ops-001` branch, so the first automated release must select a commit explicitly. The sample `deploy-to-vps_demo.yml` belongs to a pnpm/Prisma application and is untracked reference material.

## Goals / Non-Goals

**Goals:**

- Reuse the validated VPS install and reload commands.
- Tie every release and rollback instruction to an exact commit SHA.
- Keep production credentials in their current server-local file and make a failed verification visible in GitHub Actions.

**Non-Goals:**

- Reprovisioning the VPS, first clone, changing `.env`, or installing Node/pm2 during each deploy.
- Adding a build, migration, API health endpoint, test suite, domain, TLS or automatic rollback.
- Deploying feature branches or changing the manual rollback path.

## Decisions

### Trigger and serialization

Create a workflow triggered by pushes to `master` and `workflow_dispatch`, with the deployment job guarded to `refs/heads/master`. Give it the GitHub environment `booking-prod` and a production concurrency group with `cancel-in-progress: false`. A manual run on another ref exits before SSH. This follows the sample's trigger pattern while preventing a feature-branch release. Environment protection rules can gate production access without changing the workflow.

### SSH connection and trust

Use the runner's OpenSSH client and a deploy key from `booking-prod` secrets (`VPS_HOST`, `VPS_SSH_PRIVATE_KEY`, `VPS_KNOWN_HOSTS`); the login is the existing `deploy` account. Populate `known_hosts` from a verified host key during setup and require strict checking. The runner receives no Atlas or JWT credentials. Alternative: the sample's `appleboy/ssh-action`; native SSH makes host-key verification explicit and avoids a third-party action in the deploy path. The repository checkout action can be pinned to an immutable commit in implementation.

### Release revision and host state

Pass the workflow's `github.sha` as a validated 40-character hex argument to a small repository script streamed over SSH. The script runs under `deploy`, checks the path and clean tracked working tree, records `git rev-parse HEAD`, fetches `origin master`, verifies the target commit is available on `origin/master`, and checks out the exact target SHA in detached state. If the run's target is older than the current `origin/master` head, it exits without deploying, preventing a delayed run from replacing a newer release. A tracked working-tree change blocks deployment; ignored `.env` is retained. Alternative: `git pull --ff-only` from the sample; that relies on the host's current branch and can deploy a newer commit than the triggering run.

### Install, reload and verification

Verify Node major 22 and installed `npm`/`pm2`; run `npm ci --omit=dev`, then `pm2 reload booking-api --update-env` as `deploy`. Run a bounded local `curl` against `/api/products` and confirm pm2 reports the named process online; also run a public `curl` from the GitHub runner to the same path and require a JSON response. A bounded retry accommodates startup and Atlas connection time. Print the old and new SHA, not secrets. `--update-env` matches the manual runbook, while `.env` remains loaded by dotenv. Alternative: install or configure runtimes in every release; bootstrap already owns that state.

### Failure and rollback

A failed fetch, install, reload, or smoke check fails the job. The previous SHA is printed before mutation, and the runbook gives exact commands to check it out, install dependencies, restart pm2 and repeat smoke checks. Automatic rollback is deferred because it can conceal a broken release or fail for the same host reason; the operator makes the recovery decision using the recorded revision. The checkout may be left at the failed revision until rollback, which the runbook must state clearly.

## Risks / Trade-offs

- **SSH key or host-key drift** → store only the deploy key and verified host key in the protected GitHub environment; fail closed on mismatch and document rotation.
- **Delayed workflow after a newer push** → compare the requested SHA with the fetched `origin/master` head and skip stale releases before changing host files.
- **A release fails after checkout** → retain the previous SHA in logs and document rollback; the job fails rather than declaring success.
- **In-place npm install and pm2 reload can cause a brief outage** → keep the existing single-checkout model; atomic releases would require a separate deployment change.
- **No automated tests today** → use the database-backed `/api/products` smoke endpoint; `ops-005-characterization-test-harness` can add a test gate later.
- **Future TypeScript build** → `ops-004-typescript-build-pipeline` must update this workflow and the `deployment/vps` spec to install/build the compiled artifact before reload.

## Migration Plan

1. Implement and statically validate the workflow and remote script; update the README setup and rollback runbook.
2. Configure `booking-prod` with the SSH host, private key and verified host key; keep `MONGO_USER`, `MONGO_PASS` and `SECRET` only in the VPS `.env`.
3. After the change reaches `master`, run the workflow and verify that the host's deployed SHA, pm2 status and public API response match the run. The first run moves the host checkout from the `ops-001` branch to the selected `master` commit.
4. If verification fails, use the previous SHA printed by the run, follow the README rollback commands, and rerun the smoke checks. A later healthy `master` run can resume automated deployment.
