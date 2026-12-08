# Design

## Context

See `proposal.md - Why`. The repository is a plain ESM Node.js app: Express 4,
Mongoose 8, no build step, no migrations, no tests. `index.js` currently listens
on all interfaces at port 8800, and MongoDB Atlas is the only data store. The
project will get a fresh Ubuntu 24.04 VPS; the existing example workflows belong
to another project and are not used in this change.

## Goals / Non-Goals

**Goals:**

- A working, documented first deployment reachable by public IP over HTTP.
- A repeatable command sequence that GitHub Actions can later call unchanged.
- Clear separation between repository contents and server-local secrets.
- Safe defaults: dedicated app port, non-root service account, reproducible
  dependency install.
- Multiple applications can coexist on the host, each on its own port.

**Non-Goals:**

- GitHub Actions, CI/CD, Docker, blue-green or zero-downtime deploys.
- Domain name, HTTPS, redirects, HSTS.
- A reverse proxy or shared port for multiple applications.
- Firewall hardening and reboot-survival verification; both are possible
  improvements, not requirements of this change.
- Changing API behavior, fixing auth bugs, adding a health endpoint.
- Monitoring, log aggregation, alerting, backups.

## Decisions

### Manual first, automation second

Run the bootstrap and first deploy by hand over SSH, then automate the same steps
in `ops-002-github-actions-deploy`. Alternative: start with GitHub Actions — fewer
manual steps long-term, but failures mix CI, SSH and host issues, and the first
deploy has more unknowns. The manual run validates SSH, Atlas access, the public
IP and port allocation before adding CI.

### Node.js 22 LTS from NodeSource

Use Node 22 LTS installed from the NodeSource apt repository. Alternative: nvm is
convenient interactively but its PATH is fragile in non-interactive SSH and in
systemd/pm2 startup; the distro package is older. NodeSource gives a predictable
system-wide `node` and `npm` for pm2 and future CI.

### pm2 as the process supervisor

Run `node index.js` as pm2 process `booking-api` under a non-root `deploy` user.
`pm2 save` and `pm2 startup systemd` are enabled as a convenience, but boot
survival is not a verification gate for this change. Alternative: a hand-written
systemd unit is more native and avoids a global npm package, but takes more
configuration and log plumbing. pm2 is enough for a single process and keeps the
future CI command short (`pm2 reload booking-api --update-env`).

### Dedicated port per application, no reverse proxy

The host runs several applications, so each one gets its own public port:
the booking API keeps `app.listen(8800)` and is reached at
`http://<vps-ip>:8800`. No nginx, no redirect and no shared port; firewall
hardening is left for a possible follow-up. Alternative: a shared reverse proxy
on 80/443 with loopback apps;
it is a better fit later for TLS and hostname routing, but it adds a
host-wide dependency and port-routing rules that the current multi-app setup
does not need. This choice keeps applications independent and lets each one be
deployed or restarted without touching a proxy.

### Server-local `.env`, not deploy-time env

Keep `MONGO_USER`, `MONGO_PASS` and `SECRET` in
`/var/www/api-express-booking/.env`, owned by `deploy` with mode `600`. The app
already calls `dotenv.config()`. Alternative: forward secrets over SSH from
GitHub Actions as the example does; that complicates pm2 env handling and puts
production secrets in CI logs if a step is careless. CI in the next change will
only pull, install and restart.

### Track `package-lock.json`, move nodemon to devDependencies

`npm ci --omit=dev` requires a committed lockfile, but `package-lock.json` is
currently ignored. Commit it, stop ignoring it, and move `nodemon` to
`devDependencies` so production installs skip it. Alternative: use `npm install
--omit=dev` on the server; simpler but non-reproducible.

### Deploy path and account

Use `/var/www/api-express-booking` owned by `deploy` (sudo-capable for bootstrap,
not for runtime). Alternative: `/opt/...` or the home directory; `/var/www` is
conventional for web-served code. The assigned port is recorded in the host
port table so other applications do not collide with it.

### Verification endpoint

Use `GET /api/products` as the smoke check: it exists, returns 200 and exercises
MongoDB. Alternative: add a dedicated `/health` endpoint — better long-term, but
it is an API change and belongs in a separate change.

### HTTP only for this change

The API is served directly by IP and port over HTTP. No TLS, no domain, no
`secure` cookie changes. `ops-003-domain-and-tls` will add a domain and TLS later,
choosing per-app or shared-proxy exposure.

## Risks / Trade-offs

- **Public API with known auth flaws** (any valid token passes admin checks,
  password hash exposed, `isAdmin` accepted on register) → do not announce the IP
  or connect a real frontend until the auth fixes land; schedule them before
  public launch. This change does not make the app less secure, but it does make
  it reachable.
- **Short JWT `SECRET`** → generate a new long secret during bootstrap and keep it
  only in the server `.env`.
- **Atlas allowlist drift** → record the VPS IP in the runbook and update the
  allowlist when the IP changes.
- **pm2 installed globally** → pin the Node version and reinstall pm2 only during
  bootstrap; `pm2 save` keeps the process list.
- **No lockfile in git today** → commit `package-lock.json` before the first
  deploy; otherwise `npm ci` fails.
- **Port conflicts with other apps** → keep a host port table in the runbook,
  verify port 8800 is free before starting, and check `ss -ltn` after deploy.
- **No firewall yet** → the app port is directly public. Do not announce the IP
  or connect a real frontend until auth fixes, TLS and ufw hardening land; these
  are tracked as possible improvements.
- **No rollback automation** → record the previous commit SHA and document the
  `git checkout <sha> && npm ci --omit=dev && pm2 restart` path.
- **No monitoring** → rely on `pm2 logs` and manual smoke checks in this phase.

## Migration Plan

1. Record the VPS IP, SSH user/key, repository clone method and Atlas cluster.
2. Bootstrap the host: packages, Node 22, pm2, `deploy` user.
3. Check that port 8800 is free and add it to the host port table.
4. Verify Atlas access from the VPS.
5. Clone the repository to `/var/www/api-express-booking`, create `.env`, install
   dependencies.
6. Apply the lockfile change, start pm2, and verify the public port.
7. Run `pm2 ls` and load the public API in a browser.
8. Persist pm2 and update the runbook; firewall and reboot checks are optional
   improvements.
9. Rollback: checkout the previous SHA, `npm ci --omit=dev`, `pm2 restart
   booking-api`, re-run smoke checks.

## Open Questions

- Public IP, SSH user and key path of the new VPS (needed during apply, not for
  the plan).
- Is the GitHub repository private? If yes, the VPS needs a read-only deploy key
  or a token; if public, HTTPS clone is enough.
- Does the Atlas cluster already allow the VPS IP, or must it be added?
- Is port 8800 free on the shared host, or should the app move to another
  dedicated port and the port table reflect it?
