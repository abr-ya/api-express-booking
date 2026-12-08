# Proposal

## Why

The API currently runs only on a developer machine. There is no documented,
repeatable way to put it on a fresh VPS, so every deploy is ad-hoc and the
production exposure (process supervision, port allocation, database access) is
undefined. A first manual deployment gives us a working host and a validated
runbook that the later GitHub Actions change can automate.

## What Changes

- Bootstrap a fresh **Ubuntu 24.04** VPS with Node.js 22 LTS, git and pm2.
- Deploy the repository to `/var/www/api-express-booking` and install
  production dependencies with `npm ci --omit=dev`.
- Commit `package-lock.json` so installs are reproducible, and move `nodemon`
  from runtime dependencies to `devDependencies`.
- Keep runtime configuration in a server-side `.env` (MongoDB credentials and
  JWT secret) with restrictive permissions; no secrets in git or the deploy
  command.
- Keep the app on its own dedicated public port (`8800`), reachable directly at
  `http://<vps-ip>:8800`; do not add a reverse proxy, port redirect or shared
  port for multiple apps.
- Document the port allocation so other applications on the same host can use
  different ports without conflicts.
- Verify that MongoDB Atlas already permits the VPS public IP and that a real
  query succeeds.
- Run the API under pm2 as `booking-api` and persist the process list; boot
  survival is an optional improvement, not a verification gate.
- Verify the deployment with `pm2 ls` and a public API request in a browser, and
  document the manual deploy/update/rollback runbook.
- Out of scope for this change: GitHub Actions, a domain name, HTTPS, Docker,
  CI, reverse proxy, firewall hardening, reboot survival, monitoring and log
  aggregation.

## Capabilities

### New Capabilities

- `deployment/vps`: how the API is hosted on the VPS — host bootstrap, dedicated
  port allocation, process supervision, network exposure, runtime configuration
  and the manual deploy/verification procedure.

### Modified Capabilities

None. Existing API behavior and response contracts do not change.

## Impact

- `package.json` / `package-lock.json` / `.gitignore`: reproducible installs and
  no runtime dev tooling.
- `README.md`: add a production deployment/runbook section, including the port
  allocation for this app.
- `AGENTS.md`: record the VPS layout, process name, assigned port and deploy
  commands.
- New host state outside the repository: installed packages, pm2 process,
  server `.env`. Atlas Network Access already permits the host.
- No `index.js` change is required: the existing `app.listen(8800)` already binds
  the port needed for direct access.
- `.github/workflows/`: not used by this change; the demo workflows are replaced
  in `ops-002-github-actions-deploy`.
