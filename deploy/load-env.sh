#!/bin/sh
# Swarm entrypoint wrapper (deploy/stack.yml): loads the env file mounted as the Docker secret
# `app_env` into the environment, then runs the container's own command.
# REQUIRED_ENV (set per service in the stack) lists the keys the service cannot start without.
# The env file has the keys of .env.prod.example; values must be shell-safe (quote spaces).
set -eu

set -a
. /run/secrets/app_env
set +a

for key in ${REQUIRED_ENV:-}; do
  eval "value=\${$key:-}"
  [ -n "$value" ] || { echo "load-env: $key missing from the env secret" >&2; exit 1; }
done

# Defaults and names the backend expects, as docker-compose.prod.yml sets them.
if [ -n "${POSTGRES_PASSWORD:-}" ]; then export DB_PASSWORD="$POSTGRES_PASSWORD"; fi
if [ -n "${DOMAIN:-}" ]; then export MAIL_FROM_ADDRESS="${MAIL_FROM_ADDRESS:-noreply@$DOMAIN}"; fi
export MAIL_MAILER="${MAIL_MAILER:-log}"
export MAIL_PORT="${MAIL_PORT:-587}"
export LOG_LEVEL="${LOG_LEVEL:-warning}"
export GEMS_CHECKOUT_MODE="${GEMS_CHECKOUT_MODE:-off}"
export CLOUDFLARE_ENFORCE_ORIGIN="${CLOUDFLARE_ENFORCE_ORIGIN:-false}"

exec "$@"
