# Manual Deployment (Bootstrap)

Universal playbook for the **first** deployment of a small service to a single
server. It is intentionally project-agnostic: replace the `<placeholders>` with
the values for the service you are deploying.

Use it to get a working, observable deployment and to produce the contract that a
future CI/CD pipeline will automate. It is not a permanent operating model and it
does not replace infrastructure-as-code or monitoring.

## When to use

- First deployment of a new service.
- A new or rebuilt server that has no deployment automation yet.
- Recovery after a host loss.
- Validating the exact steps before turning them into a pipeline.

## Inputs to collect first

| Input | Why it matters |
|---|---|
| Server access (host, SSH user, key) | Bootstrap and verification |
| OS and architecture | Package and runtime choices |
| Runtime version | Must match the application's supported version |
| Repository and access method | Public clone or read-only deploy key |
| Deploy path and service account | Where the app lives and which user runs it |
| Database/external services and allowlist | Connectivity and least privilege |
| Secret names and source | Runtime configuration without committing secrets |
| Public hostname or IP, assigned ports | Entry point and firewall rules; one port per app on shared hosts |
| Health endpoint or smoke request | A single objective success signal |
| Release/rollback policy | What "previous working version" means |

## Phase 0 — Decide the shape

Before touching the server, write down:

- one server or several, and which component runs where;
- the process supervisor (for example systemd, pm2, supervisord, or a container
  runtime);
- the exposure model: **a dedicated port per application** (the default when the
  host runs several apps) or a **shared reverse proxy** with loopback apps;
- the deploy directory and the non-root service account;
- where runtime secrets live and who can read them;
- the health check and the rollback method.

Keep the first deployment as simple as the service allows. Do not add a container
orchestrator, a blue-green setup or a multi-node topology just for the bootstrap.

## Phase 1 — Host baseline

- Create a non-root service/ops user; use SSH keys, not passwords.
- Apply OS security updates and enable automatic security updates where possible.
- Enable time synchronization.
- Install the required runtime, package manager tooling and process supervisor.
  Install a reverse proxy only if the shared-proxy model is chosen.
- Configure the firewall: allow SSH and the port(s) assigned to this application
  (or 80/443 in the shared-proxy model). Allow SSH **before** enabling the
  firewall.
- Configure log rotation for the service, and for the proxy if one is used.
- If TLS is in scope, prepare DNS first; otherwise plan to add it later without
  changing the application.

Verification: the user can log in, the runtime reports the expected version, the
proxy starts if the shared-proxy model is used, and the firewall shows the
intended inbound policy.

## Phase 2 — Application files and dependencies

- Check out an exact revision, not a moving branch tip silently.
- Install dependencies from a committed lockfile.
- Build or compile only if the project requires it; keep build output out of the
  repository.
- Create the runtime configuration file on the server, owned by the service
  account with restrictive permissions. Never commit it.
- Run data migrations or schema changes explicitly, with a backup or a reversible
  plan.
- Verify the application starts in the foreground once before supervising it.

Verification: the process starts, loads configuration, connects to its data store,
and serves one request locally.

## Phase 3 — Process supervision

- Run the application as a managed service, not in a terminal, `tmux`, `screen` or
  `nohup`.
- Configure restart-on-failure and start-on-boot.
- Persist the supervisor's process list or unit configuration.
- Confirm where logs go and how to read the last lines.

Verification: kill the process and see it restart; reboot the host and see the
service return without a manual command.

## Phase 4 — Network exposure and port allocation

Use the exposure model chosen in Phase 0. On a host that runs several
applications, the default is one dedicated port per application.

### Dedicated port per application

- Assign a unique port to the application and record it in a host-wide port table.
- Let the application listen on its assigned port; do not redirect another port to
  it and do not multiplex several apps behind one port.
- Allow each assigned port in the firewall; keep the list of open ports equal to
  the list of deployed applications.
- Verify that no other process already owns the port before starting the app.
- If TLS is in scope, decide whether it terminates per app or in a shared proxy;
  otherwise record that the endpoint is HTTP-only.

### Shared reverse proxy

- Bind each application to the loopback interface.
- Let the proxy own the public HTTP/HTTPS ports and route by hostname or path.
- Set forwarding headers, timeouts and body-size limits deliberately.
- Block direct access to application ports from outside the host.
- Install and renew the certificate in the proxy.

Verification: the public endpoint returns the expected response on the chosen
entry point; every exposed port has a documented owner; applications do not share
a port; and, in the proxy model, direct application ports are unreachable
externally.

## Phase 5 — Data and external services

- Add the server's public IP to every allowlist it needs.
- Use a dedicated least-privilege database user.
- Confirm connectivity from the server itself, not only from a developer machine.
- Take a backup before destructive migrations.
- Record where credentials live and how they will be rotated.

Verification: the application performs a real read/write through its normal code
path.

## Phase 6 — Verification

At minimum:

- local health/smoke request succeeds;
- public health/smoke request succeeds on the assigned port (or through the
  proxy in the shared-proxy model);
- the service survives a process kill and a host reboot;
- every publicly exposed port is documented and belongs to the expected app;
- logs show no startup errors or secret values;
- the deployed revision matches the intended commit.

Run one negative check as well: an invalid route, an unauthenticated request, or a
port that should not be open. This proves the failure mode is the expected one.

## Phase 7 — Runbook and rollback

Write down, in the repository:

- the exact bootstrap and deploy commands;
- paths, service name, user, ports and configuration location;
- the health/smoke command;
- the previous revision and how to return to it;
- the migration/backup caveat, if any;
- who to contact and which logs to inspect on failure.

Rollback must be rehearsed or at least dry-run against the current revision.
"Redeploy the old commit and restart" is not a rollback plan if the old commit
cannot build or cannot read the current schema.

## What a manual deploy closes

| Outcome | Closed by |
|---|---|
| Server is reachable and minimally hardened | Phases 1, 4 |
| Application runs under supervision | Phase 3 |
| Runtime secrets are outside the repository | Phase 2 |
| Public entry point works | Phase 4 |
| Database and external services are reachable | Phase 5 |
| Deployment is objectively verified | Phase 6 |
| A repeatable runbook exists | Phase 7 |
| Inputs for CI are known | Phases 0–7 |
| First production revision is live | All phases |

## What remains for automation

| Concern | Why manual bootstrap is not enough |
|---|---|
| Build, test and deploy pipeline | Manual steps drift and depend on one operator |
| Secret distribution and rotation | Server-local files are hard to audit at scale |
| Zero-downtime / atomic releases | A restart causes a short outage |
| Automated rollback | Manual rollback is slow and error-prone under pressure |
| Migrations | Must be ordered, backed up and repeatable |
| Health checks and alerts | A successful deploy does not detect later failures |
| Log aggregation | Local logs disappear with the host |
| Backups and restore drills | Having a backup is not the same as being able to restore |
| TLS renewal | Certificates expire silently |
| Port allocation registry | A hand-maintained table drifts as apps are added or removed |
| OS and runtime patching | A one-time baseline becomes stale |
| Infrastructure as code | A hand-built host cannot be recreated reliably |
| Scaling and multi-instance behavior | A single host is a single point of failure |

## Definition of done

- [ ] The deployed revision is identified by commit SHA.
- [ ] The service is supervised and survives a reboot.
- [ ] Runtime secrets are not in git or shell history.
- [ ] The public endpoint and the local health check both pass on the assigned
      port (or through the proxy).
- [ ] Every exposed port is assigned to one application and recorded in the port
      table; no two apps share a port.
- [ ] Database allowlist and least-privilege access are verified.
- [ ] Rollback steps are written and tested or dry-run.
- [ ] The runbook contains every command needed to repeat the deploy.
- [ ] Deferred checks are recorded in the manual testing backlog, not left as
      unchecked tasks in a change.

## Anti-patterns

- Running the app as `root`, or in a terminal session that dies with SSH.
- Exposing a port without documenting which application owns it.
- Redirecting or multiplexing application ports when each app is meant to have
  its own port.
- Committing `.env`, keys or production passwords.
- Deploying an uncommitted working tree or a moving branch with no recorded SHA.
- Editing files directly on the server and not recording the change.
- Calling a deployment done because the process started, without a smoke request.
- Adding CI before the manual steps work; automation would only encode the same
  unknown failure.

## Relation to OpenSpec

- A deployment change can use this playbook as its design input and map each phase
  to tracked tasks.
- The manual deployment closes the bootstrap outcomes; a follow-up change can
  automate the validated commands.
- Checks that are useful but not required for the change go to
  `docs/manual-testing-backlog.md`.
- The final runbook is the contract for the automation change: host, user, path,
  service name, health check, environment names, migration command and rollback.
- The overall approval and branch flow is described in
  `docs/openspec-workflow.md`.
