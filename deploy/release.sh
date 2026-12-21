#!/bin/sh
# Run on the Swarm manager by .github/workflows/release.yml, from ~/campuscove/<version>/, which
# holds that release's stack.yml, load-env.sh, wait-rollout.sh and this file.
#   IMAGE_PREFIX=ghcr.io/<owner>/<repo> DOMAIN=<host> sh release.sh <stack> <version>
# Deploys the release and waits for it. If the rollout fails, Swarm has rolled back only the
# failing services: the whole stack is then put back on the release that ran before, and the
# script exits 1. After a success, the secrets of older releases are removed.
set -eu

STACK="$1"
VERSION="$2"
: "${IMAGE_PREFIX:?}" "${DOMAIN:?}"
export IMAGE_PREFIX DOMAIN
HERE=$(cd "$(dirname "$0")" && pwd)

deploy() {
  (
    cd "$HOME/campuscove/$1"
    VERSION="$1" LOAD_ENV_HASH=$(sha256sum load-env.sh | cut -c1-12) \
      docker stack deploy --with-registry-auth -c stack.yml "$STACK"
  )
}

# The release running now, read from the backend's image (…/backend:v1.3.0@sha256:…).
previous=$(docker service inspect --format '{{.Spec.TaskTemplate.ContainerSpec.Image}}' "${STACK}_backend" 2>/dev/null \
  | sed 's/@.*//; s/.*://') || previous=""
if [ "$previous" = "$VERSION" ] || [ ! -f "$HOME/campuscove/$previous/stack.yml" ]; then
  previous=""
fi
echo "Deploying $VERSION (running before: ${previous:-none})."

deploy "$VERSION"
if ! sh "$HERE/wait-rollout.sh" "$STACK"; then
  if [ -n "$previous" ]; then
    echo "Release $VERSION failed: putting the whole stack back on $previous."
    deploy "$previous"
    sh "$HERE/wait-rollout.sh" "$STACK" || echo "Rollback to $previous did not settle either: check the stack by hand."
  else
    echo "Release $VERSION failed and no previous release is known on this manager."
  fi
  exit 1
fi

# Keep the secrets of this release and of the one before (the rollback target); a manual
# rollback to an older release recreates them from the current env file.
for name in $(docker secret ls --format '{{.Name}}' | grep -E '^campuscove_(socket_)?env_v'); do
  case "$name" in
    *_"$VERSION") continue ;;
  esac
  if [ -n "$previous" ]; then
    case "$name" in *_"$previous") continue ;; esac
  fi
  docker secret rm "$name" > /dev/null 2>&1 || true
done
# Configs of other releases: Swarm refuses to remove the one in use, stack deploy recreates any other.
for name in $(docker config ls --format '{{.Name}}' | grep '^campuscove_load_env_'); do
  docker config rm "$name" > /dev/null 2>&1 || true
done
