#!/bin/sh
# Run on the Swarm manager after `docker stack deploy`: waits for every service of the stack to
# finish its rolling update. Exits 1 when Swarm rolled a service back or paused it, so the
# release job fails instead of reporting a deploy that did not happen.
#   sh wait-rollout.sh <stack> [timeout_seconds]
set -eu

STACK="$1"
TIMEOUT="${2:-300}"
waited=0

# Let Swarm register the update before the first read, or the previous status would be read.
sleep 10

while :; do
  pending=0
  for service in $(docker stack services --format '{{.Name}}' "$STACK"); do
    state=$(docker service inspect --format '{{if .UpdateStatus}}{{.UpdateStatus.State}}{{end}}' "$service")
    case "$state" in
      rollback_started|rollback_completed|rollback_paused|paused)
        echo "$service: $state"
        docker service inspect --format '{{.UpdateStatus.Message}}' "$service"
        exit 1
        ;;
      updating) pending=1 ;;
    esac
  done

  if [ "$pending" -eq 0 ]; then
    docker stack services "$STACK"
    echo "Rollout of $STACK completed."
    exit 0
  fi

  if [ "$waited" -ge "$TIMEOUT" ]; then
    echo "Rollout of $STACK still running after ${TIMEOUT}s."
    exit 1
  fi
  sleep 5
  waited=$((waited + 5))
done
