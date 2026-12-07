#!/bin/sh
# One PostgreSQL backup: a compressed custom-format dump, written atomically, then old dumps
# beyond BACKUP_RETENTION_DAYS are removed. Restore with pg_restore (docs/DEPLOYMENT.md §8).
set -eu

dir="${BACKUP_OUTPUT:-/backups}"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
target="${dir}/typinglab-${stamp}.dump"

pg_dump --format=custom --compress=9 --no-owner --file="${target}.partial"
mv "${target}.partial" "${target}"
echo "backup: wrote ${target} ($(du -h "${target}" | cut -f1))"

find "${dir}" -name 'typinglab-*.dump' -type f -mtime +"${BACKUP_RETENTION_DAYS:-14}" -print -delete
