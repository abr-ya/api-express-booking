# Tasks

## 1. Prepare the repository

- [x] 1.1 Stop ignoring `package-lock.json`, commit the generated lockfile, and verify `git ls-files package-lock.json` lists it and a clean checkout can run `npm ci`
- [x] 1.2 Move `nodemon` to `devDependencies`, run `npm install` to refresh the lockfile, and verify `npm ls nodemon --omit=dev` reports no runtime dependency
- [x] 1.3 Confirm the app keeps its existing `app.listen(8800)` binding, start it locally, and verify `curl -fsS http://127.0.0.1:8800/api/products` returns HTTP 200 and `ss -ltn` shows the port is bound
- [x] 1.4 Commit the repository changes (do not push unless asked), then verify `git status` is clean and `package-lock.json` is tracked

## 2. Bootstrap the VPS

- [x] 2.1 Create a non-root `deploy` user with sudo, install the operator SSH key, and verify `ssh deploy@<vps-ip>` succeeds without a password
- [x] 2.2 Install `git` and `curl`, add the NodeSource repository and install Node.js 22 LTS, then verify `node -v` reports 22.x
- [x] 2.3 Install pm2 globally for the deploy user and verify `pm2 -v` works in a non-interactive SSH command
- [ ] 2.4 Allow SSH and the assigned app port before enabling the firewall, run `ufw --force enable`, and verify `ufw status verbose` allows 22/tcp and 8800/tcp with default deny incoming (deferred by user — firewall is disabled for now; revisit before archive)
- [x] 2.5 Verify port 8800 is free on the shared host with `ss -ltn '( sport = :8800 )'` and record it in the host port table before deploying

## 3. Deploy the application files and configuration

- [x] 3.1 Add the VPS public IP to the Atlas Network Access list and verify from the VPS that the MongoDB shard on port 27017 is reachable
- [x] 3.2 Clone the repository into `/var/www/api-express-booking` as `deploy` (add a read-only deploy key first if the repository is private), and verify `.git` exists and `git rev-parse HEAD` matches the intended branch commit
- [x] 3.3 Create `/var/www/api-express-booking/.env` with `MONGO_USER`, `MONGO_PASS` and a freshly generated long `SECRET`, set owner `deploy` and mode `600`, and verify with `stat -c '%a %U' .env` and `git check-ignore .env`
- [x] 3.4 Run `npm ci --omit=dev` and verify `node_modules` exists, `nodemon` is absent, and `node --input-type=module -e 'import "dotenv/config"'` exits successfully
- [x] 3.5 Start the app once in the foreground, confirm the log contains `Connected to mongoDB.`, then stop it and verify the database connection used the server-local `.env`

## 4. Configure process supervision and port exposure

- [x] 4.1 Start the app with pm2 as `booking-api`, then verify `pm2 status` shows it online, `pm2 logs booking-api --lines 20` contains the MongoDB connection message, and `curl -fsS http://127.0.0.1:8800/api/products` returns HTTP 200
- [x] 4.2 Verify port 8800 has a single listener owned by the booking API (`ss -ltnp '( sport = :8800 )'`) and that no nginx/reverse-proxy configuration is required or created
- [x] 4.3 Verify the public entry point works directly with `curl -fsS http://<vps-ip>:8800/api/products`, returning HTTP 200 without a redirect
- [x] 4.4 Run `pm2 save` and `pm2 startup systemd`, then verify the generated unit is enabled
- [ ] 4.5 Reboot the VPS and verify `http://<vps-ip>:8800/api/products` returns HTTP 200 without any manual start command (deferred by user — reboot not performed yet)

## 5. Document the runbook and rollback

- [x] 5.1 Add a production deployment section to `README.md` with the bootstrap, first deploy, update and rollback commands, and verify every command matches the real paths and process name
- [x] 5.2 Add a short VPS layout note to `AGENTS.md` (path, user, process name, assigned port and host port table, `.env` location, firewall rules) and verify it matches the host
- [x] 5.3 Rehearse the rollback commands against the current SHA (no downgrade required) and verify `git checkout <sha> && npm ci --omit=dev && pm2 restart booking-api` restores the same working state

## 6. Integration verification

- [x] 6.1 From outside the VPS, verify `GET http://<vps-ip>:8800/api/products`, `/api/hotels` and `/api/hotels/countByType` all return HTTP 200
- [x] 6.2 Verify no secret is committed (`git grep` for the generated secret and Atlas password returns nothing) and that `.env` remains ignored
- [x] 6.3 Record the VPS IP, deploy user, assigned port, repository remote and Atlas allowlist entry in the local `.env.deploy` and `AGENTS.md`, and verify tracked docs use `<vps-ip>` placeholders

## Workflow follow-up

- Archive the change after the deployment is verified and the runbook is reviewed.
- Create `ops-002-github-actions-deploy` from the backlog and reuse the validated commands.
