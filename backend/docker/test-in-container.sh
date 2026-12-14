#!/bin/sh
# `make test-coverage`: runs `php <args>` on a copy of the backend inside the container.
#
# On Docker Desktop for Windows, PHP's DirectoryIterator lists only part of a large folder of the bind mount (scandir
# and find see all of it). PHPUnit lists the coverage sources that way, so from /var/www/html the report counted 131
# of the 218 files of app/ (2,523 lines instead of 8,075). The copy lives on the container's own disk, where it sees
# every file.
# Reports written to coverage/ are copied back so the host can open them.
set -e

SRC=/var/www/html
WORK=/tmp/backend-tests

rm -rf "$WORK"
mkdir -p "$WORK"
tar -C "$SRC" --exclude=./node_modules --exclude=./coverage --exclude=./storage/logs -cf - . | tar -C "$WORK" -xf -
mkdir -p "$WORK/storage/logs"
cd "$WORK"

status=0
php "$@" || status=$?

if [ -d coverage ]; then
  rm -rf "$SRC/coverage"
  cp -r coverage "$SRC/coverage"
fi
exit $status
