#!/usr/bin/env bash
# Nightly database backup. Keeps 14 days on the server and, when BACKUP_S3_URI
# is set (for example s3://my-backups/search100), copies each file to S3 with
# the AWS CLI. Photos and videos are already in S3 and are not part of this.
#
# Example cron line (crontab -e):
#   30 2 * * * BACKUP_S3_URI=s3://my-backups/search100 /opt/search100/deploy/backup.sh >> /var/log/search100-backup.log 2>&1
#
# Restore:
#   gunzip -c backups/search100-<time>.sql.gz | docker compose -f deploy/compose.yml exec -T mysql \
#     sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot search100'
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p backups
chmod 700 backups

stamp=$(date -u +%Y%m%dT%H%M%SZ)
file="backups/search100-$stamp.sql.gz"

docker compose --file compose.yml exec -T mysql sh -c \
  'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction --quick --routines --events --set-gtid-purged=OFF search100' \
  | gzip -9 > "$file.partial"
mv "$file.partial" "$file"
echo "$(date -u +%FT%TZ) wrote $file ($(du -h "$file" | cut -f1))"

ls -1t backups/search100-*.sql.gz | tail -n +15 | xargs -r rm --

if [[ -n "${BACKUP_S3_URI:-}" ]]; then
  aws s3 cp "$file" "${BACKUP_S3_URI%/}/" --only-show-errors
  echo "$(date -u +%FT%TZ) copied to ${BACKUP_S3_URI%/}/"
fi
