# Respaldo y restauración (T9.5)

El plan gratuito de Supabase no trae PITR ni respaldos descargables confiables: los respaldos son un dump diario cifrado, guardado **fuera de GitHub y fuera de Supabase**.

## Qué se respalda
| Qué | Cómo | Archivo |
|---|---|---|
| Datos de la base (`public` + cuentas `auth.users` / `auth.identities`) | `pg_dump --data-only` | `db-AAAAMMDDTHHMMSSZ.dump.gpg` |
| Storage (`patient-files`, `org-resources`) | `aws s3 sync` contra el S3 de Supabase Storage | `storage-AAAAMMDDTHHMMSSZ.tar.gpg` |

El esquema **no** va en el dump: la fuente de verdad son las migraciones del repo. Todo se cifra con AES-256 (gpg) antes de salir del runner. El archivo no se sube como artefacto de GitHub.

## Configuración (una sola vez)
1. Crear un bucket **privado** en un almacenamiento S3-compatible distinto de Supabase (Cloudflare R2, Backblaze B2…), con una clave solo para ese bucket.
2. Secrets del repo (Settings → Secrets and variables → Actions):
   - `SUPABASE_DB_URL`: cadena de conexión de Postgres (pooler en modo sesión, puerto 5432).
   - `BACKUP_PASSPHRASE`: clave larga y aleatoria. **Guardala también en un gestor de contraseñas: sin ella los respaldos no se pueden abrir.**
   - `BACKUP_BUCKET`, `BACKUP_S3_ENDPOINT`, `BACKUP_ACCESS_KEY_ID`, `BACKUP_SECRET_ACCESS_KEY`: el bucket de destino.
   - `STORAGE_S3_ENDPOINT`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`: S3 de Supabase Storage (Project Settings → Storage → S3 Connection). Opcionales: sin ellos solo se respalda la base.
3. Correr el workflow **Respaldo** a mano (Actions → Run workflow) y confirmar que aparecen los dos archivos en el bucket.

El workflow corre todos los días a las 03:00 (Argentina).

## Retención
Se conservan todos los respaldos de los últimos 30 días y, además, el primero de cada mes durante 12 meses (base y Storage por separado). El resto se borra al final de cada corrida (`scripts/backup-retention.mjs`, con tests).

## Restaurar
Sobre un proyecto Supabase vacío (el mismo o uno nuevo):
1. Aplicar el esquema: `supabase link` + `supabase db push` (todas las migraciones, sin seed).
2. Bajar el archivo del bucket y descifrarlo:
   ```bash
   gpg --decrypt --output db.dump db-AAAAMMDDTHHMMSSZ.dump.gpg
   ```
3. Cargar los datos con los triggers de auditoría y de estado apagados (así `audit_logs` no se duplica):
   ```bash
   PGOPTIONS='-c session_replication_role=replica' \
     pg_restore --dbname="$TARGET_DB_URL" --data-only --no-owner --disable-triggers db.dump
   ```
4. Storage: descifrar y desempaquetar `storage-….tar.gpg` y subir cada carpeta a su bucket con `aws s3 sync <carpeta> s3://<bucket> --endpoint-url <S3 de Supabase>`.
5. Verificar: contar filas de las tablas principales y entrar con una cuenta real.

Las contraseñas de las cuentas viajan en `auth.users` (hash). Si se restaura en un proyecto nuevo, la anon key y la URL cambian: actualizar las variables de Vercel.

## Prueba de restauración
`scripts/restore-drill.sh` hace el recorrido completo (respaldar → cifrar → descifrar → restaurar en otra base → comparar filas tabla por tabla). **Solo restaura en la base que se le indica en `TARGET_DB_URL`: usar siempre una descartable, nunca producción.**

Última prueba (13/12/2026), con datos sintéticos entre dos Postgres 17 de Docker, ejecutando el script tal cual: las filas de todas las tablas de `public`, `auth.users` y `auth.identities` coincidieron. Los avisos de `pg_dump` sobre claves foráneas circulares son esperables y quedan resueltos por `session_replication_role=replica`.

**Pendiente del dueño:** repetir la prueba una vez contra el proyecto real (restaurando a un proyecto Supabase descartable) y anotar la fecha acá. No se probó el respaldo de Storage ni la subida al bucket (requieren credenciales reales).
