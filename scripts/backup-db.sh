#!/bin/bash
# ==============================================================================
# Automated PostgreSQL Backup (Docker-ready, Custom .dump, R2 Off-site, 7d/30d retention)
# Cron example (02:00 WIB daily):
#   0 2 * * * cd /path/to/yayasan_pabe && /bin/bash scripts/backup-db.sh >> /var/log/backup-yayasan.log 2>&1
# ==============================================================================

set -euo pipefail

if [ -z "${BACKUP_DIR:-}" ]; then
  if [ -w "/var/backups" ] || [ -w "/var/backups/yayasan-db" ]; then
    BACKUP_DIR="/var/backups/yayasan-db"
  else
    BACKUP_DIR="${HOME}/backups/yayasan-db"
  fi
fi
CONTAINER_NAME="${DB_CONTAINER_NAME:-yayasan-db}"
DB_NAME="${POSTGRES_DB:-db_yayasan_gsm}"
DB_USER="${POSTGRES_USER:-pabe_user}"
TIMESTAMP=$(date +"%Y-%m-%d_%H-%M-%S")
FILE_NAME="db_yayasan_${TIMESTAMP}.dump"
BACKUP_FILE="${BACKUP_DIR}/${FILE_NAME}"

mkdir -p "${BACKUP_DIR}"

# Load relevant env vars safely without failing on spaces/comments
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source <(grep -E '^(DATABASE_URL|R2_ACCOUNT_ID|R2_ACCESS_KEY_ID|R2_SECRET_ACCESS_KEY|R2_BUCKET_NAME|POSTGRES_DB|POSTGRES_USER)=' .env || true)
  set +a
  DB_NAME="${POSTGRES_DB:-$DB_NAME}"
  DB_USER="${POSTGRES_USER:-$DB_USER}"
fi

echo "[$(date)] Starting PostgreSQL backup..."

# Never pass -t to docker exec in cron; TTY corrupts binary .dump stdout
if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -qx "${CONTAINER_NAME}"; then
  echo "Using Docker container: ${CONTAINER_NAME} (${DB_NAME})"
  docker exec "${CONTAINER_NAME}" pg_dump -U "${DB_USER}" -Fc "${DB_NAME}" > "${BACKUP_FILE}"
elif [ -n "${DATABASE_URL:-}" ]; then
  echo "Using direct host pg_dump via DATABASE_URL"
  pg_dump -Fc "${DATABASE_URL}" > "${BACKUP_FILE}"
else
  echo "Error: Docker container '${CONTAINER_NAME}' not running and DATABASE_URL is unset." >&2
  exit 1
fi

if [ ! -s "${BACKUP_FILE}" ]; then
  rm -f "${BACKUP_FILE}"
  echo "Error: Backup file is empty (0 bytes)." >&2
  exit 1
fi

echo "Local backup saved: ${BACKUP_FILE} ($(du -h "${BACKUP_FILE}" | cut -f1))"

# Off-site replication to Cloudflare R2
if [ -n "${R2_ACCOUNT_ID:-}" ] && [ -n "${R2_ACCESS_KEY_ID:-}" ] && [ -n "${R2_SECRET_ACCESS_KEY:-}" ]; then
  R2_BUCKET="${R2_BUCKET_NAME:-ypabe-storage}"
  R2_ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
  R2_TARGET_KEY="backups/database/${FILE_NAME}"

  echo "Uploading to Cloudflare R2 (${R2_TARGET_KEY})..."
  if command -v aws >/dev/null 2>&1; then
    AWS_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID}" \
    AWS_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY}" \
    aws s3 cp "${BACKUP_FILE}" "s3://${R2_BUCKET}/${R2_TARGET_KEY}" \
      --endpoint-url "${R2_ENDPOINT}" \
      --region auto \
      --quiet
    echo "R2 upload completed (aws)."
  elif command -v rclone >/dev/null 2>&1; then
    rclone copyto "${BACKUP_FILE}" "r2:${R2_BUCKET}/${R2_TARGET_KEY}" --quiet
    rclone delete "r2:${R2_BUCKET}/backups/database" --min-age 30d || true
    echo "R2 upload & 30d retention completed (rclone)."
  else
    echo "Warning: Neither 'aws' nor 'rclone' CLI found. Skipping R2 upload." >&2
  fi
fi

# Local 7-day retention
find "${BACKUP_DIR}" -type f \( -name "db_yayasan_*.dump" -o -name "db_yayasan_*.sql.gz" \) -mtime +7 -delete
echo "[$(date)] Backup completed."
