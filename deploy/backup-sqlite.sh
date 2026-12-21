#!/usr/bin/env bash
set -euo pipefail

# Respaldo consistente de SQLite (WAL seguro) y archivos en storage/.
# Nunca usar `cp` en caliente sobre una base SQLite con modo WAL.

APP_DIR="${APP_DIR:-/opt/raiz-viva}"
DB_PATH="${DB_PATH:-$APP_DIR/data/raiz-viva.db}"
STORAGE_DIR="${STORAGE_DIR:-$APP_DIR/storage}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

STAMP="$(date -u +%Y%m%d-%H%M%S)"
OUT_DB="$BACKUP_DIR/raiz-viva-$STAMP.db"
OUT_STORAGE="$BACKUP_DIR/storage-$STAMP.tar.gz"

if ! command -v sqlite3 >/dev/null 2>&1; then
  echo "Error: sqlite3 no está instalado." >&2
  exit 1
fi

if [[ ! -f "$DB_PATH" ]]; then
  echo "Error: no existe la base de datos en $DB_PATH" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

sqlite3 "$DB_PATH" ".timeout 5000" ".backup '$OUT_DB'"
chmod 600 "$OUT_DB"

if [[ -d "$STORAGE_DIR" ]]; then
  tar -czf "$OUT_STORAGE" -C "$(dirname "$STORAGE_DIR")" "$(basename "$STORAGE_DIR")"
  chmod 600 "$OUT_STORAGE"
fi

# Retención de los últimos 14 días (configurable con RETENTION_DAYS)
find "$BACKUP_DIR" -type f \( -name "raiz-viva-*.db" -o -name "storage-*.tar.gz" \) -mtime +"$RETENTION_DAYS" -delete

echo "Respaldo completado: $OUT_DB"
if [[ -f "$OUT_STORAGE" ]]; then
  echo "Archivos respaldados: $OUT_STORAGE"
fi
