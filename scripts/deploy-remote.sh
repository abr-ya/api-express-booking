#!/usr/bin/env bash
set -Eeuo pipefail

EXPECTED_USER="${SERVICE_USER:-deploy}"
APP_DIR="${APP_DIR:-/var/www/api-express-booking}"
APP_NAME="${PM2_APP:-booking-api}"
BRANCH="master"
LOCAL_URL="${LOCAL_CHECK_URL:-http://127.0.0.1:8800/api/products}"
REQUIRED_NODE_MAJOR=22
MAX_ATTEMPTS="${SMOKE_ATTEMPTS:-20}"
RETRY_DELAY="${SMOKE_RETRY_DELAY:-2}"

PREVIOUS_SHA=""
TARGET_SHA=""

log() {
  printf '%s\n' "$*"
}

fail() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

on_exit() {
  local status=$?
  if [ "$status" -ne 0 ] && [ -n "$PREVIOUS_SHA" ]; then
    printf 'Deployment failed; previous SHA: %s\n' "$PREVIOUS_SHA" >&2
  fi
}
trap on_exit EXIT

[ "$#" -eq 1 ] || fail "usage: deploy-remote.sh <40-character-commit-sha>"
TARGET_SHA="$1"
printf '%s' "$TARGET_SHA" | grep -Eq '^[0-9a-fA-F]{40}$' ||
  fail "target SHA must be a 40-character hexadecimal commit SHA"
TARGET_SHA="$(printf '%s' "$TARGET_SHA" | tr 'A-F' 'a-f')"

ACTUAL_USER="$(id -un)"
[ "$ACTUAL_USER" = "$EXPECTED_USER" ] ||
  fail "script must run as $EXPECTED_USER (current user: $ACTUAL_USER)"

[ -d "$APP_DIR" ] || fail "deployment path does not exist: $APP_DIR"
cd "$APP_DIR"
APP_DIR_REAL="$(pwd -P)"
GIT_TOP="$(git rev-parse --show-toplevel 2>/dev/null)" ||
  fail "deployment path is not a git checkout: $APP_DIR"
[ "$GIT_TOP" = "$APP_DIR_REAL" ] ||
  fail "deployment path is not the git checkout root: $APP_DIR"

for cmd in git node npm pm2 curl; do
  command -v "$cmd" >/dev/null 2>&1 || fail "required command not found: $cmd"
done

NODE_VERSION="$(node -p 'process.versions.node')" ||
  fail "could not determine Node.js version"
NODE_MAJOR="${NODE_VERSION%%.*}"
[ "$NODE_MAJOR" = "$REQUIRED_NODE_MAJOR" ] ||
  fail "Node.js $REQUIRED_NODE_MAJOR is required (found $NODE_VERSION)"

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  fail "working tree has tracked changes; refusing to deploy"
fi

PREVIOUS_SHA="$(git rev-parse HEAD)" ||
  fail "could not read the previous commit SHA"
log "Previous SHA: $PREVIOUS_SHA"
log "Target SHA: $TARGET_SHA"

git fetch --prune origin "+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}"

REMOTE_HEAD="$(git rev-parse "refs/remotes/origin/${BRANCH}")" ||
  fail "could not resolve origin/${BRANCH} after fetch"
git cat-file -e "${TARGET_SHA}^{commit}" 2>/dev/null ||
  fail "target commit is not available after fetch: $TARGET_SHA"

if ! git merge-base --is-ancestor "$TARGET_SHA" "$REMOTE_HEAD"; then
  fail "target commit is not on origin/${BRANCH}: $TARGET_SHA"
fi

if [ "$TARGET_SHA" != "$REMOTE_HEAD" ]; then
  log "Run is superseded: origin/${BRANCH} is at $REMOTE_HEAD; leaving production untouched."
  exit 0
fi

git -c advice.detachedHead=false checkout --detach "$TARGET_SHA"
[ "$(git rev-parse HEAD)" = "$TARGET_SHA" ] ||
  fail "checkout did not move HEAD to the target SHA"

log "Installing production dependencies..."
npm ci --omit=dev

log "Reloading pm2 process $APP_NAME..."
pm2 reload "$APP_NAME" --update-env

pm2_is_online() {
  pm2 jlist 2>/dev/null | node -e '
    const fs = require("fs");
    const name = process.argv[1];
    let apps;
    try {
      apps = JSON.parse(fs.readFileSync(0, "utf8"));
    } catch {
      process.exit(1);
    }
    const app = Array.isArray(apps) ? apps.find((entry) => entry.name === name) : null;
    process.exit(app && app.pm2_env && app.pm2_env.status === "online" ? 0 : 1);
  ' "$APP_NAME"
}

local_api_is_json() {
  local body code
  body="$(mktemp)"
  code="$(curl --silent --show-error --max-time 5 --output "$body" --write-out '%{http_code}' "$LOCAL_URL" 2>/dev/null || true)"
  if [ "$code" = "200" ] &&
    node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));' "$body" 2>/dev/null; then
    rm -f "$body"
    return 0
  fi
  rm -f "$body"
  return 1
}

attempt=1
while [ "$attempt" -le "$MAX_ATTEMPTS" ]; do
  if pm2_is_online && local_api_is_json; then
    log "Local smoke check passed: $APP_NAME is online and $LOCAL_URL returned HTTP 200 JSON."
    log "Deployed SHA: $TARGET_SHA"
    log "Previous SHA: $PREVIOUS_SHA"
    exit 0
  fi
  log "Waiting for $APP_NAME and $LOCAL_URL (attempt $attempt/$MAX_ATTEMPTS)..."
  if [ "$attempt" -lt "$MAX_ATTEMPTS" ]; then
    sleep "$RETRY_DELAY"
  fi
  attempt=$((attempt + 1))
done

fail "local smoke check failed after $MAX_ATTEMPTS attempts"
