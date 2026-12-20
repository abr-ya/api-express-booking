# Proposal

## Why

The first VPS deployment works, but updates still require an operator to repeat the runbook over SSH. Automating that validated sequence will make releases repeatable and give each production deployment a traceable Git commit and smoke-check result.

## What Changes

- Add a GitHub Actions deployment workflow for pushes to `master` and manual runs from `master`, using a `booking-prod` environment and serialized deployments.
- Deploy the triggering commit to the existing `deploy` checkout with Node 22, `npm ci --omit=dev`, and the `booking-api` pm2 process.
- Check the local API and pm2 status after reload, record the deployed and previous commit SHAs, and provide a documented rollback path on failure.
- Document the GitHub environment inputs, initial setup, deployment checks, and recovery commands in the production runbook.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `deployment/vps`: add an automated release path and adapt deployment verification so GitHub Actions can verify a release without a browser session, while preserving the manual procedure.

## Impact

- New workflow under `.github/workflows/`; updates to `README.md` and the `deployment/vps` spec.
- GitHub Actions needs SSH connection credentials in `booking-prod`. MongoDB and JWT secrets remain only in the server-local `.env`.
- No API route, response, database schema, package dependency, port, or process name changes.
