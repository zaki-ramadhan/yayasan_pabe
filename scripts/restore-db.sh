#!/bin/bash
# ==============================================================================
# PostgreSQL Disaster Recovery & Restore Script (Docker + R2)
# Usage:
#   ./scripts/restore-db.sh /var/backups/yayasan-db/db_yayasan_YYYY-MM-DD_HH-MM-SS.dump --confirm
#   ./scripts/restore-db.sh --from-r2 latest --confirm
# ==============================================================================

set -euo pipefail

SOURCE_ARG="${1:-}"
SECOND_ARG="${2:-}"
THIRD_ARG="${3:-}"

if [ -z "${SOURCE_ARG}" ]; then
  echo "Usage:"
  echo "  ./scripts/restore-db.sh <path-to-file.dump|.sql.gz> --confirm"
  echo "  ./scripts/restore-db.sh --from-r2 <filename|latest> --confirm"
  exit 1
fi

if [ "${SECOND_ARG}" != "--confirm" ] && [ "${THIRD_ARG}" != "--confirm" ]; then
  echo "WARNING: This operation overwrites existing database tables!"
  echo "Re-run with --confirm to proceed."
  exit 1
fi

CONTAINER_NAME="${DB_CONTAINER_NAME:-yayasan-db}"
WEB_CONTAINER="${WEB_CONTAINER_NAME:-yayasan-web}"
DB_NAME="${POSTGRES_DB:-db_yayasan_gsm}"
DB_USER="${POSTGRES_USER:-pabe_user}"

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  source <(grep -E '^(DATABASE_URL|R2_ACCOUNT_ID|R2_ACCESS_KEY_ID|R2_SECRET_ACCESS_KEY|R2_BUCKET_NAME|POSTGRES_DB|POSTGRES_USER)=' .env || true)
  set +a
  DB_NAME="${POSTGRES_DB:-$DB_NAME}"
  DB_USER="${POSTGRES_USER:-$DB_USER}"
fi

RESTORE_FILE=""
TEMP_DOWNLOAD=false
WEB_WAS_STOPPED=false

cleanup() {
  if [ "${TEMP_DOWNLOAD}" = true ] && [ -n "${RESTORE_FILE}" ] && [ -f "${RESTORE_FILE}" ]; then
    rm -f "${RESTORE_FILE}"
  fi
  if [ "${WEB_WAS_STOPPED}" = true ]; then
    echo "Restarting web container (${WEB_CONTAINER})..."
    docker start "${WEB_CONTAINER}" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

if [ "${SOURCE_ARG}" == "--from-r2" ]; then
  R2_TARGET="${SECOND_ARG}"
  if [ -z "${R2_ACCOUNT_ID:-}" ] || [ -z "${R2_ACCESS_KEY_ID:-}" ] || [ -z "${R2_SECRET_ACCESS_KEY:-}" ]; then
    echo "Error: Incomplete Cloudflare R2 credentials in .env." >&2
    exit 1
  fi

  R2_BUCKET="${R2_BUCKET_NAME:-ypabe-storage}"
  R2_ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"

  if [ "${R2_TARGET}" == "latest" ]; then
    echo "Resolving latest backup in Cloudflare R2..."
    if command -v aws >/dev/null 2>&1; then
      R2_TARGET=$(AWS_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID}" AWS_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY}" \
        aws s3 ls "s3://${R2_BUCKET}/backups/database/" --endpoint-url "${R2_ENDPOINT}" \
        | awk '{print $4}' | grep -E '\.(dump|sql\.gz)$' | sort | tail -n 1)
    elif command -v rclone >/dev/null 2>&1; then
      R2_TARGET=$(rclone lsf "r2:${R2_BUCKET}/backups/database/" --files-only \
        | grep -E '\.(dump|sql\.gz)$' | sort | tail -n 1)
    else
      echo "Error: 'aws' or 'rclone' CLI is required to query R2." >&2
      exit 1
    fi

    if [ -z "${R2_TARGET}" ]; then
      echo "Error: No backup files found in R2 backups/database/." >&2
      exit 1
    fi
    echo "Latest backup found: ${R2_TARGET}"
  fi

  EXT="${R2_TARGET##*.}"
  [[ "${R2_TARGET}" == *.sql.gz ]] && EXT="sql.gz"
  RESTORE_FILE="/tmp/r2_restore_$(date +%s).${EXT}"
  TEMP_DOWNLOAD=true

  echo "Downloading ${R2_TARGET} from Cloudflare R2..."
  if command -v aws >/dev/null 2>&1; then
    AWS_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID}" \
    AWS_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY}" \
    aws s3 cp "s3://${R2_BUCKET}/backups/database/${R2_TARGET}" "${RESTORE_FILE}" \
      --endpoint-url "${R2_ENDPOINT}" \
      --region auto
  elif command -v rclone >/dev/null 2>&1; then
    rclone copyto "r2:${R2_BUCKET}/backups/database/${R2_TARGET}" "${RESTORE_FILE}"
  fi
else
  RESTORE_FILE="${SOURCE_ARG}"
fi

if [ ! -s "${RESTORE_FILE}" ]; then
  echo "Error: Backup file missing or empty: ${RESTORE_FILE}" >&2
  exit 1
fi

USE_DOCKER=false
if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -qx "${CONTAINER_NAME}"; then
  USE_DOCKER=true
fi

# Stop Next.js container briefly to avoid active DB connections during restore
if [ "${USE_DOCKER}" = true ] && docker ps --format '{{.Names}}' | grep -qx "${WEB_CONTAINER}"; then
  echo "Stopping ${WEB_CONTAINER} temporarily..."
  docker stop "${WEB_CONTAINER}" >/dev/null
  WEB_WAS_STOPPED=true
fi

echo "[$(date)] Restoring database from ${RESTORE_FILE}..."

if [ "${USE_DOCKER}" = true ]; then
  if [[ "${RESTORE_FILE}" == *.sql.gz ]]; then
    gunzip -c "${RESTORE_FILE}" | docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}"
  else
    docker cp "${RESTORE_FILE}" "${CONTAINER_NAME}:/tmp/restore.dump"
    docker exec "${CONTAINER_NAME}" pg_restore \
      -U "${DB_USER}" \
      -d "${DB_NAME}" \
      --clean \
      --if-exists \
      --no-owner \
      /tmp/restore.dump
    docker exec "${CONTAINER_NAME}" rm -f /tmp/restore.dump
  fi

  echo "Verifying restored tables..."
  docker exec "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -c 'SELECT count(*) AS total_user FROM "User";'
  docker exec "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" -c 'SELECT count(*) AS total_donation FROM "Donation";'
else
  if [ -z "${DATABASE_URL:-}" ]; then
    echo "Error: Docker container not running and DATABASE_URL is unset." >&2
    exit 1
  fi
  if [[ "${RESTORE_FILE}" == *.sql.gz ]]; then
    gunzip -c "${RESTORE_FILE}" | psql "${DATABASE_URL}"
  else
    pg_restore -d "${DATABASE_URL}" --clean --if-exists --no-owner "${RESTORE_FILE}"
  fi
  psql "${DATABASE_URL}" -c 'SELECT count(*) AS total_user FROM "User";'
  psql "${DATABASE_URL}" -c 'SELECT count(*) AS total_donation FROM "Donation";'
fi

echo "Database restore completed successfully."
