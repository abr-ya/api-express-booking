# Spec Delta

## ADDED Requirements

### Requirement: Automated production deployment

A current push to `master` or an authorized manual run from `master` SHALL deploy that run's exact commit to the existing VPS as the `deploy` service account. Production deployments SHALL execute one at a time and SHALL record the new and previous commit SHAs. A stale run SHALL leave the deployment untouched.

#### Scenario: Push to master

- **GIVEN** production deployment access is configured
- **AND** the triggering commit is still at the head of `master`
- **WHEN** a commit is pushed to `master`
- **THEN** the workflow deploys that commit to `/var/www/api-express-booking`
- **AND** the recorded deployed SHA matches the triggering commit
- **AND** a concurrent production run cannot modify the checkout at the same time

#### Scenario: Manual production release

- **GIVEN** an operator selects `master` for a manual workflow run
- **WHEN** the run starts
- **THEN** it deploys the selected `master` commit under the same verification rules

#### Scenario: Manual run from another ref

- **WHEN** an operator starts the deployment workflow from a ref other than `master`
- **THEN** that run does not change the production checkout or process

#### Scenario: Superseded run

- **GIVEN** a newer commit is already at the head of `master`
- **WHEN** an earlier run reaches the deployment step
- **THEN** it does not change the production checkout or process

### Requirement: Automated release failure reporting

The deployment workflow SHALL report failure when installation, process reload, or smoke verification fails, and SHALL retain the previous commit SHA so an operator can follow the documented rollback procedure.

#### Scenario: Smoke check fails

- **GIVEN** the previous deployed commit SHA has been recorded
- **WHEN** the new release fails its smoke check
- **THEN** the workflow is marked failed
- **AND** the previous SHA is available in the run output for rollback
- **AND** the release is not reported as successful

## MODIFIED Requirements

### Requirement: Deployment verification

Every deployment SHALL be verified by checking the supervised process and a public API response. Manual deployments SHALL support a browser check; automated deployments SHALL make the equivalent checks as part of the workflow. A release SHALL be considered successful only when both checks pass.

#### Scenario: Successful smoke check

- **GIVEN** the API has just been started
- **WHEN** the operator runs `pm2 ls` and opens `http://<vps-ip>:8800/api/products` in a browser
- **THEN** `booking-api` is shown as online
- **AND** the browser displays the JSON response with HTTP 200
- **AND** the deploy is considered successful only if both checks pass

#### Scenario: Automated smoke check

- **GIVEN** the workflow has reloaded the new revision
- **WHEN** it checks the supervised process and requests `http://<vps-ip>:8800/api/products`
- **THEN** `booking-api` is online and the endpoint returns HTTP 200 with a JSON response
- **AND** the workflow reports success only after both checks pass
