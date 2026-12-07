# Spec Delta

## Purpose

Defines how the booking API is hosted on a single Ubuntu VPS: host bootstrap, dedicated port allocation, runtime configuration, process supervision, network exposure and the manual deployment/verification procedure.

## ADDED Requirements

### Requirement: Host baseline

A fresh Ubuntu 24.04 host SHALL provide Node.js 22 LTS, git, a process supervisor and ufw before the application is started.

#### Scenario: Bootstrap completed

- **GIVEN** a fresh Ubuntu 24.04 VPS reachable over SSH
- **WHEN** the bootstrap procedure finishes
- **THEN** `node` reports a 22.x version
- **AND** `git` and the process supervisor are installed and runnable
- **AND** ufw is enabled with an explicit inbound policy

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

### Requirement: Process supervision and restart on boot

The API process SHALL be supervised, restarted after a crash, and restored automatically after a host reboot.

#### Scenario: Host reboot

- **GIVEN** the API is running under the process supervisor and the process list is persisted
- **WHEN** the VPS reboots
- **THEN** the API is running again without manual intervention
- **AND** its logs are available for inspection

### Requirement: Dedicated application port

Each application on the shared host SHALL use its own dedicated public port. The API SHALL be reachable over plain HTTP at `http://<vps-ip>:8800`, and the firewall SHALL allow that port plus SSH without redirecting traffic from another application port.

#### Scenario: Public request on the dedicated port

- **GIVEN** the API is running on port 8800 and the firewall allows it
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

Every deployment SHALL end with a smoke check that proves the API is serving requests locally and through the public entry point.

#### Scenario: Successful smoke check

- **GIVEN** the API has just been started
- **WHEN** the operator requests `/api/products` on `127.0.0.1:8800` and on `<vps-ip>:8800`
- **THEN** both requests return HTTP 200
- **AND** the deploy is considered successful only if both checks pass
