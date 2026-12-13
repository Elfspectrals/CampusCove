#!/bin/sh
# Run on the Swarm manager after `docker stack deploy`: waits until every service of the stack
# has finished its rolling update and runs all its replicas.
# Exits 1 when Swarm rolled a service back or paused it, or on timeout.
#   sh wait-rollout.sh <stack> [timeout_seconds]
set -eu

STACK="$1"
TIMEOUT="${2:-420}"
waited=0

# Let Swarm register the update before the first read, or the previous status would be read.
sleep 10

while :; do
  pending=""
  for service in $(docker stack services --format '{{.Name}}' "$STACK"); do
    state=$(docker service inspect --format '{{if .UpdateStatus}}{{.UpdateStatus.State}}{{end}}' "$service")
    case "$state" in
      rollback_started|rollback_completed|rollback_paused|paused)
        echo "$service: $state"
        docker service inspect --format '{{.UpdateStatus.Message}}' "$service"
        docker service ps --no-trunc --format '{{.Name}} {{.Image}} {{.CurrentState}} {{.Error}}' "$service" | head -5
        exit 1
        ;;
      updating)
        pending="$pending $service(updating)"
        continue
        ;;
    esac
    # Also covers the first deploy, which has no update status: count healthy running tasks.
    desired=$(docker service inspect --format '{{.Spec.Mode.Replicated.Replicas}}' "$service")
    running=$(docker service ps --filter desired-state=running --format '{{.CurrentState}}' "$service" | grep -c '^Running' || true)
    [ "$running" -ge "$desired" ] || pending="$pending $service($running/$desired)"
  done

  if [ -z "$pending" ]; then
    docker stack services "$STACK"
    echo "Rollout of $STACK completed."
    exit 0
  fi

  if [ "$waited" -ge "$TIMEOUT" ]; then
    echo "Rollout of $STACK not finished after ${TIMEOUT}s:$pending"
    exit 1
  fi
  sleep 5
  waited=$((waited + 5))
done
