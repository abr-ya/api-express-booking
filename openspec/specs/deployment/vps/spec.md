# deployment/vps Specification

## Purpose
Defines how the booking API is hosted on a single Ubuntu VPS: host bootstrap, dedicated port allocation, runtime configuration, process supervision, network exposure and the manual deployment/verification procedure.

## Requirements

### Requirement: Host baseline

A fresh Ubuntu 24.04 host SHALL provide Node.js 22 LTS, git and a process supervisor before the application is started.

#### Scenario: Bootstrap completed

- **GIVEN** a fresh Ubuntu 24.04 VPS reachable over SSH
- **WHEN** the bootstrap procedure finishes
- **THEN** `node` reports a 22.x version
- **AND** `git` and the process supervisor are installed and runnable

### Requirement: Application checkout and dependencies

The application SHALL run from `/var/www/api-express-booking` with production dependencies installed from a committed lockfile, and development-only tooling SHALL NOT be required at runtime.

#### Scenario: Fresh checkout on the host

- **GIVEN** the bootstrap is complete
- **WHEN** the repository is cloned to `/var/www/api-express-booking` and dependencies are installed
- **THEN** the install uses the committed lockfile
- **AND** the application starts with `node index.js`
- **AND** no development dependency is needed for startup

### Requirement: Runtime configuration

MongoDB credentials and the JWT signing secret SHALL be supplied through a server-local environment file readable only by the service account, and SHALL NOT be stored in the repository or passed through deploy commands.

#### Scenario: Configuration loaded from the server

- **GIVEN** a server-local `.env` with `MONGO_USER`, `MONGO_PASS` and `SECRET`
- **WHEN** the API process starts
- **THEN** it connects to MongoDB using those values
- **AND** the file is not present in git
- **AND** its permissions restrict access to the service account

### Requirement: Process supervision

The API process SHALL run under a process supervisor, be visible in its process list and restart after a crash.

#### Scenario: Supervised process is online

- **GIVEN** the API is running under the process supervisor
- **WHEN** the operator runs the supervisor's process list command
- **THEN** the `booking-api` process is shown as online
- **AND** its logs are available for inspection

### Requirement: Dedicated application port

Each application on the shared host SHALL use its own dedicated public port. The API SHALL be reachable over plain HTTP at `http://<vps-ip>:8800`, without redirecting traffic from another application port.

#### Scenario: Public request on the dedicated port

- **GIVEN** the API is running on port 8800
- **WHEN** a client requests `http://<vps-ip>:8800/api/products`
- **THEN** the API response is returned with HTTP 200
- **AND** no redirect is required to reach it

#### Scenario: Applications do not share a port

- **GIVEN** several applications with different assigned ports on the same host
- **WHEN** a client requests each application's port
- **THEN** each port is served by its own application
- **AND** port 8800 has only the booking API listener

### Requirement: Database network allowlist

MongoDB Atlas SHALL allow connections from the VPS public IP, and the API SHALL successfully query the database after deployment.

#### Scenario: Database reachable from the VPS

- **GIVEN** the VPS public IP is present in the Atlas Network Access list
- **WHEN** the API performs a database query
- **THEN** the query succeeds and returns data

### Requirement: Manual deployment and rollback procedure

An operator SHALL be able to deploy a new revision and roll back to the previous revision using documented commands, without editing files on the server by hand.

#### Scenario: Deploy a new revision

- **GIVEN** a working deployment and a new commit on `master`
- **WHEN** the operator follows the documented update procedure
- **THEN** the host checks out the new revision, installs dependencies and restarts the supervised process
- **AND** the previous revision is recorded for rollback

#### Scenario: Roll back a failed deploy

- **GIVEN** a deploy that fails the smoke check
- **WHEN** the operator follows the documented rollback procedure
- **THEN** the previous revision is checked out and the process is restarted
- **AND** the smoke check passes again

### Requirement: Deployment verification

Every deployment SHALL be verified by checking the supervised process list and loading a public API response in a browser.

#### Scenario: Successful smoke check

- **GIVEN** the API has just been started
- **WHEN** the operator runs `pm2 ls` and opens `http://<vps-ip>:8800/api/products` in a browser
- **THEN** `booking-api` is shown as online
- **AND** the browser displays the JSON response with HTTP 200
- **AND** the deploy is considered successful only if both checks pass
