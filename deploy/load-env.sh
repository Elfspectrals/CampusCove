#!/bin/sh
# Swarm entrypoint wrapper (deploy/stack.yml): loads the release's env file, mounted as the
# Docker secret `app_env`, into the environment, then runs the container's own command.
# The env file has the same keys as .env.prod.example; values must be shell-safe (quote spaces).
set -eu

set -a
. /run/secrets/app_env
set +a

: "${DOMAIN:?DOMAIN missing from the env secret}"
: "${POSTGRES_PASSWORD:?POSTGRES_PASSWORD missing from the env secret}"
: "${REALTIME_SHARED_SECRET:?REALTIME_SHARED_SECRET missing from the env secret}"

# Values the backend derives from the env file, as docker-compose.prod.yml does.
export APP_URL="https://$DOMAIN"
export FRONTEND_URL="https://$DOMAIN"
export CORS_ALLOWED_ORIGINS="https://$DOMAIN"
export DB_PASSWORD="$POSTGRES_PASSWORD"
export MAIL_FROM_ADDRESS="${MAIL_FROM_ADDRESS:-noreply@$DOMAIN}"
export MAIL_MAILER="${MAIL_MAILER:-log}"
export LOG_LEVEL="${LOG_LEVEL:-warning}"
export GEMS_CHECKOUT_MODE="${GEMS_CHECKOUT_MODE:-off}"

exec "$@"
