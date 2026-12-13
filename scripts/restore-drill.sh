#!/usr/bin/env bash
# Prueba de restauración (T9.5): respalda una base, descifra el archivo, lo restaura en otra base
# y compara la cantidad de filas tabla por tabla.
# Uso: SOURCE_DB_URL=... TARGET_DB_URL=... bash scripts/restore-drill.sh
#   SOURCE_DB_URL  base a respaldar (puede ser la de producción: solo se lee)
#   TARGET_DB_URL  base DESCARTABLE donde restaurar. Nunca producción.
#   APPLY_MIGRATIONS=1  aplica supabase/migrations a la base destino antes de restaurar (si está vacía)
# Necesita pg_dump/pg_restore/psql 17 y gpg.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SOURCE_DB_URL:?Falta SOURCE_DB_URL}"
: "${TARGET_DB_URL:?Falta TARGET_DB_URL}"
[[ "$SOURCE_DB_URL" != "$TARGET_DB_URL" ]] || { echo "El destino no puede ser el origen"; exit 1; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
export BACKUP_PASSPHRASE="${BACKUP_PASSPHRASE:-clave-de-prueba}"

SUPABASE_DB_URL="$SOURCE_DB_URL" BACKUP_OUT="$WORK" bash scripts/backup.sh
ENC="$(ls "$WORK"/db-*.dump.gpg)"
gpg --batch --quiet --decrypt --pinentry-mode loopback --passphrase-fd 3 --output "$WORK/restored.dump" "$ENC" 3<<<"$BACKUP_PASSPHRASE"

if [[ "${APPLY_MIGRATIONS:-}" == "1" ]]; then
  for file in supabase/migrations/*.sql; do psql "$TARGET_DB_URL" -q -v ON_ERROR_STOP=1 -f "$file" >/dev/null; done
fi

# Con session_replication_role=replica no se disparan los triggers de auditoría ni de estado:
# los datos vuelven tal cual estaban, sin filas de auditoría duplicadas.
PGOPTIONS='-c session_replication_role=replica' \
  pg_restore --dbname="$TARGET_DB_URL" --data-only --no-owner --disable-triggers "$WORK/restored.dump"

COUNTS="select format('%s.%s=%s', schemaname, relname, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', schemaname, relname), false, true, '')))[1]::text)
  from pg_stat_user_tables where schemaname = 'public' or (schemaname = 'auth' and relname in ('users','identities')) order by 1"
diff <(psql "$SOURCE_DB_URL" -Atc "$COUNTS") <(psql "$TARGET_DB_URL" -Atc "$COUNTS") && echo "RESTAURACIÓN OK: las filas coinciden tabla por tabla."
