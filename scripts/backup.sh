#!/usr/bin/env bash
# Respaldo cifrado de la base y de Storage (T9.5). Lo corre .github/workflows/backup.yml.
# Variables:
#   SUPABASE_DB_URL     cadena de conexión de Postgres (pooler de sesión, puerto 5432)
#   BACKUP_PASSPHRASE   clave de cifrado (guardarla también fuera de GitHub: sin ella no se restaura)
#   BACKUP_OUT          carpeta de salida (por defecto ./backup-out)
#   BACKUP_BUCKET       bucket S3 privado de destino (si falta, no se sube nada: modo prueba)
#   AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / BACKUP_S3_ENDPOINT   credenciales del destino
#   STORAGE_S3_ENDPOINT / STORAGE_ACCESS_KEY_ID / STORAGE_SECRET_ACCESS_KEY   S3 de Supabase Storage (opcional)
set -euo pipefail

: "${SUPABASE_DB_URL:?Falta SUPABASE_DB_URL}"
: "${BACKUP_PASSPHRASE:?Falta BACKUP_PASSPHRASE}"
OUT="${BACKUP_OUT:-./backup-out}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$OUT"
umask 077

encrypt() {
  gpg --batch --yes --quiet --symmetric --cipher-algo AES256 --pinentry-mode loopback \
    --passphrase-fd 3 --output "$2" "$1" 3<<<"$BACKUP_PASSPHRASE"
  rm -f "$1"
}

# Solo datos: el esquema sale de las migraciones del repo. Se incluyen las cuentas (auth.users / identities).
echo "Respaldando la base…"
pg_dump "$SUPABASE_DB_URL" --format=custom --data-only --no-owner --no-privileges \
  --table='public.*' --table=auth.users --table=auth.identities --file="$OUT/db-$STAMP.dump"
encrypt "$OUT/db-$STAMP.dump" "$OUT/db-$STAMP.dump.gpg"

if [[ -n "${STORAGE_S3_ENDPOINT:-}" ]]; then
  echo "Respaldando Storage…"
  WORK="$(mktemp -d)"
  trap 'rm -rf "$WORK"' EXIT
  for bucket in patient-files org-resources; do
    AWS_ACCESS_KEY_ID="$STORAGE_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$STORAGE_SECRET_ACCESS_KEY" \
      aws s3 sync "s3://$bucket" "$WORK/$bucket" --endpoint-url "$STORAGE_S3_ENDPOINT" --only-show-errors
  done
  tar -C "$WORK" -cf "$OUT/storage-$STAMP.tar" .
  encrypt "$OUT/storage-$STAMP.tar" "$OUT/storage-$STAMP.tar.gpg"
fi

if [[ -z "${BACKUP_BUCKET:-}" ]]; then
  echo "BACKUP_BUCKET no está definido: respaldo solo local en $OUT"
  exit 0
fi

echo "Subiendo…"
for file in "$OUT"/*-"$STAMP".*.gpg; do
  aws s3 cp "$file" "s3://$BACKUP_BUCKET/backups/$(basename "$file")" --endpoint-url "$BACKUP_S3_ENDPOINT" --only-show-errors
done

echo "Aplicando la retención…"
aws s3 ls "s3://$BACKUP_BUCKET/backups/" --endpoint-url "$BACKUP_S3_ENDPOINT" \
  | node "$(dirname "$0")/backup-retention.mjs" \
  | while read -r key; do
      aws s3 rm "s3://$BACKUP_BUCKET/backups/$key" --endpoint-url "$BACKUP_S3_ENDPOINT" --only-show-errors
    done
echo "Listo."
