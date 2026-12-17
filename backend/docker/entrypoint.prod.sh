#!/bin/sh
set -e
# Broken on purpose (branch test/rollback-broken-release, never merged): every backend task
# exits at start, so Swarm rolls the update back and release.sh puts the stack back on the
# previous release.
echo "entrypoint: this release is broken on purpose, exiting" >&2
exit 1
# The env is only known at run time, so the caches are built here rather than in the image.
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan event:cache
exec "$@"
