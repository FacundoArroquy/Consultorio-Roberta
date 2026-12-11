# Permisos, RLS y Storage — Consultorio NutriFree (T0.3)

Fuente: PDF §03 (acceso), §15 (auditoría), §16 (seguridad). Tablas según [`erd.md`](erd.md) y [`diccionario-datos.md`](diccionario-datos.md).
Estado: **propuesta para validar**. Se implementa en T1.3 (acceso + RLS base) y en cada fase para sus tablas.

Alineado a buenas prácticas de ISO/IEC 27001 (mínimo privilegio, segregación de funciones, trazabilidad). **No** implica certificación ni cumplimiento legal; el marco legal argentino (Leyes 25.326 y 26.529) se revisa en T9.6.

---

## 0. Acceso histórico y cierre en T1.3

La migración de T1.3 cierra el acceso a las tablas históricas al aplicarse. La aplicación al proyecto en la nube corresponde al plan de la Fase 9.

- La migración `supabase/migrations/20260915005329_create_consultorio_schema.sql` habilita RLS pero crea políticas `for all to anon, authenticated using (true) with check (true)` sobre `patients`, `consultations`, `evolution_rows` y `events`, y otorga `select, insert, update, delete` a `anon`. Con RLS así, la protección es nula.
- La **anon key** figuraba en `assets/supabase-config.js` y sigue en el historial de git. La anon key es pública por diseño; el problema es que, combinada con esas políticas, da acceso total sin login.
- **Corrección:** T1.3 elimina esas políticas y los `grant` a `anon`, renombra las tablas viejas a `legacy_*` sin acceso para `anon`/`authenticated` y crea el modelo nuevo con RLS por organización/rol/asignación. T9.4 rota la anon key y retira las tablas viejas.
- **Recomendación:** si el proyecto en la nube ya tiene datos reales, aplicar antes un hotfix que solo revoque `anon` y borre las políticas `using (true)` (decisión del dueño; está fuera del alcance de esta fase de documentación).

---

## 1. Roles

| Rol (`organization_members.role`) | Quién | Alcance |
|---|---|---|
| `admin` | Propietario/a del consultorio | Todo lo de **su** organización: pacientes, datos clínicos, configuración, miembros, aprobación de métodos, auditoría. |
| `nutricionista` | Profesional que atiende | Datos clínicos **solo de pacientes asignados** (`patient_assignments`). Recursos del consultorio (planes base, menús, recetas, biblioteca). |
| `administrativo` | Secretaría (rol futuro, a confirmar) | Datos administrativos de pacientes y agenda. **Sin acceso clínico** por defecto. |

Reglas generales:
- `anon` (sin login) **no tiene ningún permiso** en ninguna tabla ni bucket.
- No hay registro público: los usuarios se invitan (dashboard o Edge Function con service role, T1.4).
- La `service_role` **nunca** va al frontend; solo en Edge Functions o scripts de migración/backup.
- Un usuario puede pertenecer a más de una organización; nunca ve datos de una organización de la que no es miembro activo.

### Regla de asignación de paciente

```
can_access_patient(p) =
    miembro activo de patients.organization_id con rol 'admin'
 OR existe patient_assignments activo (archived_at is null)
    con patient_id = p y user_id = auth.uid(),
    y el usuario sigue siendo miembro activo 'nutricionista' de esa organización
```

- El rol `administrativo` **nunca** cumple `can_access_patient`, aunque tenga una asignación (un trigger impide asignarle pacientes).
- Al dar de alta un paciente, un trigger crea la asignación del `responsible_professional_id`. Si quien da el alta es `nutricionista`, debe ser la responsable (si no, no podría ver lo que creó).
- Reasignar = archivar la asignación vieja + crear una nueva (queda en `audit_logs`). Solo `admin`.

---

## 2. Matriz rol × tabla × acción

Leyenda:
- **S** select · **I** insert · **U** update · **A** archivar/restaurar (update de `archived_at`) · **—** sin acceso.
- **org**: cualquier fila de su organización. **asig**: solo filas de pacientes donde `can_access_patient(patient_id)`. **propio**: solo filas propias (`user_id`/`professional_id` = `auth.uid()`).
- **D (delete físico): no permitido en ninguna tabla para ningún rol.** No se otorga `DELETE` a `authenticated`. El PDF exige archivar sin borrar historia (§03) y conservar documentos entregados (§13, §15). Correcciones = update auditado o nueva versión.

### Acceso y organización

| Tabla | admin | nutricionista | administrativo |
|---|---|---|---|
| organizations | S U (org) | S (org) | S (org) |
| profiles | S (miembros de su org) · U (propio) | S (miembros de su org) · U (propio) | S (miembros de su org) · U (propio) |
| organization_members | S I U A (org) | S (org) | S (org) |
| patients | S I U A (org) | S U A (asig) · I (queda asignada) | S I U (org) · A — |
| patient_assignments | S I A (org) | S (propio) | — |

`patients` solo tiene columnas administrativas, por eso el administrativo puede verla sin ver datos clínicos. La edad y la última consulta del listado salen de `v_patient_list` (security invoker): para el administrativo, las columnas que dependen de tablas clínicas vuelven vacías porque la RLS de esas tablas no le devuelve filas.

### Clínicas

Todas con la misma regla: `can_access_patient(patient_id)` en `USING` y en `WITH CHECK`.

| Tabla | admin | nutricionista | administrativo |
|---|---|---|---|
| clinical_histories | S I U A (org) | S I U A (asig) | — |
| patient_conditions | S I U A (org) | S I U A (asig) | — |
| family_histories | S I U A (org) | S I U A (asig) | — |
| medications | S I U A (org) | S I U A (asig) | — |
| supplements | S I U A (org) | S I U A (asig) | — |
| dietary_assessments | S I U A (org) | S I U A (asig) | — |
| consultations | S I U¹ A (org) | S I U¹ A (asig) | — |
| body_measurements | S I U¹ A (org) | S I U¹ A (asig) | — |
| bioimpedance_assessments | S I U¹ A (org) | S I U¹ A (asig) | — |
| clinical_goals | S I U A (org) | S I U A (asig) | — |
| anthropometry_assessments | S I U⁶ A (org) | S I U⁶ A (asig) | — |
| anthropometry_measurements | S I U⁶ A (org) | S I U⁶ A (asig) | — |
| anthropometry_results | S I U⁶ A (org) | S I U⁶ A (asig) | — |
| laboratory_studies | S I U A (org) | S I U A (asig) | — |
| laboratory_results | S I U A (org) | S I U A (asig) | — |
| calculation_methods | S I U² A (org) | S (org) | — |
| laboratory_analytes | S I U A (org) | S I (org, solo `is_custom`) | — |

¹ Solo columnas de contenido y solo mientras la consulta esté en `borrador`. `status` y `finalized_*` no se pueden actualizar directamente (privilegios por columna, §3.1). Pasar a `finalizada` solo con la RPC `finalizar_consulta`. Con `finalizada`, la consulta y sus mediciones/Omron quedan en **solo lectura** (policy + trigger `private.enforce_state_transition()`, §3.1); se corrigen únicamente con la RPC `corregir_registro`.
² Solo columnas de contenido y solo en `pendiente`/`validacion`. Pasar a `aprobado` solo con la RPC `aprobar_metodo`; `pendiente ↔ validacion` y `→ obsoleto` con la RPC `cambiar_estado_metodo` (§3.1). Una fila `aprobado` es inmutable (nueva versión para cambios); solo puede pasar a `obsoleto`.
⁶ Igual que ¹ para la evaluación antropométrica (`anthropometry_assessments.status`): editable en `borrador`; `finalizada` solo con la RPC `finalizar_antropometria`; después, la evaluación, sus mediciones y resultados quedan en solo lectura salvo `corregir_registro`.

### Operativas

| Tabla | admin | nutricionista | administrativo |
|---|---|---|---|
| nutrition_plans | S I U A (org) | S I U A (asig) | — |
| nutrition_plan_versions | S I U³ A (org) | S I U³ A (asig) | — |
| documents | S I⁴ A (org) | S I⁴ A (asig) | — |
| appointments | S I U A (org) | S I U A (propio o asig) | S I U A (org) |
| meal_templates | S I U A (org) | S I U A (org) | — ⁵ |
| weekly_menus / weekly_menu_items | S I U A (org) | S I U A (org) | — ⁵ |
| recipes / recipe_ingredients | S I U A (org) | S I U A (org) | — ⁵ |
| library_resources | S I U A (org) | S I U A (org) | — ⁵ |
| audit_logs | S (org) | — | — |

³ Solo columnas de contenido y solo en `borrador`/`pendiente_revision`/`aprobado`. `status`, `approved_*`, `delivered_*`, `delivered_document_id` y `replaced_by_version_id` no se actualizan directamente (§3.1): `borrador ↔ pendiente_revision → aprobado` y `→ archivado` con la RPC `cambiar_estado_plan`; `aprobado → entregado` solo con la RPC `marcar_plan_entregado`. Después la versión es inmutable (solo pasa a `reemplazado`, dentro de `marcar_plan_entregado`, cuando se entrega una versión nueva).
⁴ `documents` no tiene `UPDATE` de metadatos de archivo (`storage_path`, `size_bytes`, `mime_type`, `checksum_sha256`, `snapshot`); solo `title`/`observations` mientras no esté entregado, y archivado. Se registra vía RPC `registrar_version_documento`.
⁵ Recursos del consultorio: no son datos clínicos, pero por mínimo privilegio el administrativo no los ve hasta que la profesional decida lo contrario.

`appointments.notes` es visible para el administrativo: la UI debe aclarar que no es lugar para datos clínicos.

### Inmutables por trigger (para cualquier rol, incluso `admin`)

- `organization_id`, `patient_id`, `created_at`, `created_by` no cambian en `UPDATE`.
- Mover una fila a otro paciente u organización está prohibido (FKs compuestas + trigger).
- `audit_logs`: sin `UPDATE`, `DELETE` ni `TRUNCATE`.

---

## 3. Patrón de políticas RLS

Toda tabla de `public`: `enable row level security` + `force row level security` en las clínicas. Políticas separadas por acción (`select`, `insert`, `update`), siempre `to authenticated`. Nunca `to anon`, nunca `using (true)`.

Ejemplo de tabla clínica (ilustrativo, se escribe en la migración de cada fase):

```sql
create policy consultations_select on public.consultations
  for select to authenticated
  using ( private.can_access_patient(patient_id) );

create policy consultations_insert on public.consultations
  for insert to authenticated
  with check ( private.can_access_patient(patient_id) );

create policy consultations_update on public.consultations
  for update to authenticated
  using ( private.can_access_patient(patient_id) and status = 'borrador' )
  with check ( private.can_access_patient(patient_id) and status = 'borrador' );
```

Grants: `revoke all on all tables in schema public from anon;` y a `authenticated` solo `select, insert, update` (nunca `delete`, nunca `truncate`). En las tablas con estado protegido el `update` se otorga **por columna** (§3.1).

### 3.1 Protección de transiciones de estado

Aplica a `consultations`, `anthropometry_assessments` (`borrador → finalizada`), `calculation_methods` (`→ aprobado`) y `nutrition_plan_versions` (`→ entregado`), y a los hijos de una consulta/evaluación finalizada.

Problema: si las RPCs fueran `security invoker` y la policy de `UPDATE` tuviera `with check (can_access_patient(patient_id))`, cualquiera con acceso al paciente podría hacer un `PATCH` directo por PostgREST (`status = 'finalizada'`, `'aprobado'`, `'entregado'`) salteando la RPC y sus validaciones.

**Decisión: tres capas.**

1. **Privilegios por columna (barrera principal).** En estas tablas no se otorga `UPDATE` a nivel tabla: `revoke update on <tabla> from authenticated;` y luego `grant update (<columnas de contenido>) on <tabla> to authenticated;`. Quedan **fuera** del grant `status` y las columnas de cierre: `finalized_at/by` (consultas y evaluaciones), `approved_on/by` (métodos), `approved_at/by`, `delivered_at/by`, `delivered_document_id`, `replaced_by_version_id` (versiones de plan). Un `PATCH` que las incluya falla con `permission denied` antes de evaluar la RLS. Nota: `revoke update (status) ...` solo no alcanza si existe un `grant update` a nivel tabla; por eso se revoca la tabla y se otorga columna por columna. Las columnas comunes SISTEMA (`created_*`, `organization_id`, `patient_id`, derivados) también quedan fuera del grant.
2. **RPCs `security definer` acotadas para las transiciones.** `finalizar_consulta`, `finalizar_antropometria`, `aprobar_metodo`, `cambiar_estado_metodo`, `cambiar_estado_plan`, `marcar_plan_entregado` y `corregir_registro` (ver §7). Todas:
   - `security definer`, `set search_path = ''` y nombres totalmente calificados; dueño `postgres`; `revoke execute ... from public, anon;` `grant execute ... to authenticated;`.
   - Como saltean la RLS, **verifican todo explícitamente** al inicio: leen la fila con `for update`, chequean `private.can_access_patient(patient_id)` (o `private.has_org_role(organization_id, array['admin'])` para métodos), el estado de origen y los requisitos de la transición. Si algo falla, lanzan excepción sin modificar nada.
   - Actualizan **solo** las columnas de estado/cierre de la fila indicada (nunca SQL dinámico con nombres que vengan del cliente; `corregir_registro` usa una whitelist fija de tablas/columnas que **excluye** las de estado).
   - Antes del `UPDATE` hacen `perform set_config('app.via_rpc', '<nombre_rpc>', true)` (local a la transacción) para la capa 3.
3. **Trigger `private.enforce_state_transition()` (defensa en profundidad).** `BEFORE INSERT OR UPDATE` en las cuatro tablas:
   - En `INSERT`: fuerza el estado inicial (`borrador` / `pendiente`) y deja en `null` las columnas de cierre, sin importar lo que mande el cliente.
   - En `UPDATE`, si cambia `status` o una columna de cierre: exige que `current_setting('app.via_rpc', true)` sea una RPC autorizada para esa transición y que la transición esté en la máquina de estados (tabla abajo). Si no, excepción.
   - Si la fila ya está `finalizada` / `aprobado` / `entregado` (o `reemplazado`), rechaza **todo** `UPDATE` salvo: la marca `corregir_registro` (consultas y evaluaciones), la transición permitida de la tabla abajo, o un cambio que solo toque `archived_at` (archivar/restaurar).
   - Trigger hermano `private.guard_finalized_children()` `BEFORE INSERT OR UPDATE` en `body_measurements`, `bioimpedance_assessments` (padre: consulta) y `anthropometry_measurements`, `anthropometry_results` (padre: evaluación): si el padre está `finalizada`, rechaza salvo con la marca de `corregir_registro`.

Máquina de estados permitida:

| Tabla | Transición | Solo vía RPC |
|---|---|---|
| `consultations` | `borrador → finalizada` | `finalizar_consulta` |
| `anthropometry_assessments` | `borrador → finalizada` | `finalizar_antropometria` |
| `calculation_methods` | `pendiente ↔ validacion`; `pendiente`/`validacion`/`aprobado → obsoleto` | `cambiar_estado_metodo` (admin) |
| `calculation_methods` | `pendiente`/`validacion → aprobado` | `aprobar_metodo` (admin) |
| `nutrition_plan_versions` | `borrador ↔ pendiente_revision`; `pendiente_revision → aprobado`; `borrador`/`pendiente_revision`/`aprobado → archivado` | `cambiar_estado_plan` |
| `nutrition_plan_versions` | `aprobado → entregado`; versión entregada anterior `entregado → reemplazado` | `marcar_plan_entregado` |

Cualquier otra (ej. `finalizada → borrador`, `entregado → aprobado`, `obsoleto → aprobado`) se rechaza siempre, incluso desde una RPC.

Sobre `set_config`: el cliente **no** puede fijar `app.via_rpc` por su cuenta. PostgREST no expone SQL arbitrario y solo publica funciones del esquema `public`; `pg_catalog.set_config` no es invocable por la API. Regla de código: **ninguna** función de `public` puede llamar a `set_config` con un nombre o valor que venga del cliente (revisión en PR + test que lista funciones de `public` con `set_config` en su cuerpo). Aun si la marca se falsificara, la capa 1 bloquea el `PATCH` directo.

Alternativa descartada: RPCs `security invoker` + solo el trigger con la marca. Funciona, pero deja una única barrera; se prefiere que el permiso de escritura de las columnas de estado directamente no exista para `authenticated`.

---

## 4. Helpers SQL previstos

Todos en el esquema `private` (no expuesto por la API), `language sql stable`, **`security definer`** con **`set search_path = ''`** (nombres totalmente calificados) para evitar recursión de RLS sobre `organization_members`/`patient_assignments` y ataques por `search_path`. `revoke execute ... from public, anon;` `grant usage on schema private to authenticated;` (necesario porque las policies de tablas y de `storage.objects` llaman a estos helpers) y `grant execute ... to authenticated;`. Sin `grant` sobre tablas de `private`. Usan `(select auth.uid())` para que Postgres lo evalúe una sola vez por consulta.

| Firma | Devuelve | Propósito |
|---|---|---|
| `private.is_org_member(org uuid)` | boolean | El usuario actual es miembro activo (`archived_at is null`) de `org`. |
| `private.has_org_role(org uuid, roles text[])` | boolean | Miembro activo de `org` con un rol incluido en `roles`. Ej.: `has_org_role(organization_id, array['admin'])`. |
| `private.can_access_patient(patient uuid)` | boolean | Regla de asignación de la §1 (admin de la organización del paciente, o nutricionista con asignación activa). |
| `private.current_user_org_ids()` | setof uuid | Organizaciones activas del usuario. Para políticas `organization_id in (select private.current_user_org_ids())` en tablas no clínicas (mejor rendimiento que llamar a `is_org_member` por fila). |
| `private.storage_path_org(path text)` | uuid | Extrae y valida (sin lanzar error) el primer segmento de la ruta de Storage. `null` si no es UUID. |
| `private.storage_path_patient(path text)` | uuid | Idem segundo segmento. |

Triggers (también en `private`):

| Función | Tipo | Propósito |
|---|---|---|
| `private.set_audit_columns()` | `BEFORE INSERT OR UPDATE`, invoker | Setea `created_by`/`updated_by` = `auth.uid()`, `updated_at = now()`; impide cambiar `organization_id`, `patient_id`, `created_*`. |
| `private.audit_row_change()` | `AFTER INSERT OR UPDATE`, **definer** | Escribe en `audit_logs` (tabla sin grants de escritura para `authenticated`). Detecta `archive`/`restore` por cambio de `archived_at`. Lee el motivo de `current_setting('app.change_reason', true)`. |
| `private.enforce_state_transition()` | `BEFORE INSERT OR UPDATE`, invoker | Máquina de estados de `consultations`, `anthropometry_assessments`, `calculation_methods`, `nutrition_plan_versions`: estado inicial en `INSERT`, transiciones válidas solo con la marca `app.via_rpc` de la RPC autorizada y filas cerradas en solo lectura salvo `corregir_registro` (§3.1). Defensa en profundidad sobre los privilegios por columna. |
| `private.guard_finalized_children()` | `BEFORE INSERT OR UPDATE`, invoker | Hijos de una consulta/evaluación `finalizada` en solo lectura salvo `corregir_registro` (§3.1). |
| `private.prevent_audit_mutation()` | `BEFORE UPDATE OR DELETE` + `BEFORE TRUNCATE` en `audit_logs` | Lanza excepción siempre. |
| `private.compute_<tabla>_derived()` | `BEFORE INSERT OR UPDATE`, invoker | Calcula columnas SISTEMA y `calc_snapshot` (ver `erd.md` §1). |
| `private.assign_responsible_on_patient_insert()` | `AFTER INSERT` en `patients`, definer | Crea la `patient_assignments` del responsable. |
| `private.validate_assignment()` | `AFTER INSERT OR UPDATE` en `patient_assignments` | Tras aplicar RLS, valida el paciente y la membresía activa `admin`/`nutricionista` de la misma organización. |

Nombres unificados: `docs/plan/fase-1-infra-auth-rls.md` (T1.3) usa los mismos (`is_org_member`, `has_org_role`, `can_access_patient`).

---

## 5. Storage

| Bucket | Público | Contenido | Ruta |
|---|---|---|---|
| `patient-files` | **No** | Adjuntos de consulta, estudios, PDFs entregados (planes, carnet, informes) | `{organization_id}/{patient_id}/{document_id}.{ext}` |
| `org-resources` | **No** | Logo, firma, planes base, fotos de recetas, biblioteca | `{organization_id}/{tipo}/{uuid}.{ext}` (`tipo` = `branding`, `meal_templates`, `recipes`, `library`) |

Reglas:
- Rutas solo con IDs, **nunca** nombres, DNI ni datos del paciente en la ruta o el nombre de archivo. El nombre original, si se quiere mostrar, va en `documents.title`.
- Políticas sobre `storage.objects` (`to authenticated`):
  - `patient-files` — `select` e `insert` si `bucket_id = 'patient-files'` y `private.can_access_patient(private.storage_path_patient(name))` y `private.storage_path_org(name)` coincide con la organización del paciente.
  - `org-resources` — `select` si `private.is_org_member(private.storage_path_org(name))` con rol `admin`/`nutricionista`; `insert` igual. El rol `administrativo` sin acceso (coherente con §2).
  - **Sin `update` ni `delete`** en ningún bucket: un archivo subido no se reemplaza; una corrección es un archivo nuevo con nueva fila en `documents` (`previous_version_id`).
- Lectura **solo por URL firmada** de corta duración (propuesta: 60 s para vista previa/descarga, máximo 5 min). Nunca URLs públicas ni firmadas largas guardadas en la base.
- Límites a nivel de bucket (`file_size_limit`, `allowed_mime_types`). Propuesta a validar: 10 MB por archivo; `application/pdf`, `image/jpeg`, `image/png`. Se valida también en el cliente, pero la que manda es la del bucket.
- Orden de alta: la RPC `registrar_version_documento` valida permiso y devuelve la ruta → el cliente sube el archivo → la RPC confirma tamaño/MIME/checksum. Archivos huérfanos (subidos sin fila confirmada) se listan para limpieza manual por admin (no se borran automáticamente).

---

## 6. Auditoría (`audit_logs`)

- Triggers `private.audit_row_change()` en **todas las tablas clínicas**, `patients`, `patient_assignments`, `organization_members`, `calculation_methods`, `nutrition_plan_versions`, `documents` y `appointments`.
- Inmutable: sin grants de escritura para `authenticated`, triggers que bloquean `UPDATE`/`DELETE`/`TRUNCATE` (también frente a la service role, que saltea RLS pero no triggers).
- Lectura: solo `admin` de la organización (vista restringida en T9.3).
- `old_values`/`new_values` contienen datos clínicos de las columnas cambiadas: por eso solo los ve `admin`. Nunca se envían a logs técnicos (consola, Vercel, Sentry).
- Lecturas: Postgres no audita `SELECT` por trigger. Se auditan las lecturas sensibles que pasan por RPC (exportación de historia clínica, generación de informes). El registro de cada URL firmada queda como mejora a evaluar.
- Logs técnicos del cliente y de Edge Functions: sin datos clínicos ni identificadores personales (solo IDs).

---

## 7. RPCs sensibles previstas

Funciones en `public` (llamadas con `supabase.rpc()`), `revoke execute from public, anon`, `grant execute to authenticated`.

- **`security definer` acotadas** (las que cambian estado o corrigen filas cerradas, porque `authenticated` no tiene `UPDATE` sobre esas columnas ni sobre filas cerradas): `finalizar_consulta`, `finalizar_antropometria`, `corregir_registro`, `aprobar_metodo`, `cambiar_estado_metodo`, `cambiar_estado_plan`, `marcar_plan_entregado`. Reglas de §3.1: `set search_path = ''`, chequeo explícito de `can_access_patient` / `has_org_role` y del estado de origen, solo tocan la fila y columnas previstas y fijan la marca `app.via_rpc`.
- **`security invoker`** (la RLS se sigue aplicando): `registrar_version_documento` y las posteriores de lectura/exportación, con verificación explícita de rol al inicio.

| RPC | Quién | Qué hace |
|---|---|---|
| `finalizar_consulta(p_consultation_id uuid)` | admin, nutricionista asig | `borrador → finalizada`, setea `finalized_at/by`. Requiere fecha y profesional. Auditada (`finalize`). |
| `finalizar_antropometria(p_assessment_id uuid)` | admin, nutricionista asig | Igual que `finalizar_consulta` para `anthropometry_assessments`. Auditada (`finalize`). |
| `corregir_registro(p_table text, p_record_id uuid, p_changes jsonb, p_reason text)` | admin, nutricionista asig | Corrige una consulta o evaluación antropométrica finalizada, o sus mediciones/Omron/resultados. `p_reason` obligatorio, mínimo 10 caracteres (mismo criterio que `pantallas.md`). Setea `app.change_reason` para que el trigger lo registre (`correct`) con valores anteriores y nuevos. Recalcula derivados. |
| `aprobar_metodo(p_method_id uuid)` | admin | `pendiente/validacion → aprobado`, setea `approved_on/by`. Rechaza si faltan versión, variables o unidades. Auditada (`approve_method`). |
| `cambiar_estado_metodo(p_method_id uuid, p_status text)` | admin | `pendiente ↔ validacion` y `→ obsoleto` (§3.1). Auditada (`update`). |
| `cambiar_estado_plan(p_version_id uuid, p_status text)` | admin, nutricionista asig | `borrador ↔ pendiente_revision`, `pendiente_revision → aprobado` (setea `approved_at/by`) y `→ archivado` (§3.1). Auditada (`update`). |
| `marcar_plan_entregado(p_version_id uuid, p_document_id uuid)` | admin, nutricionista asig | Requiere versión `aprobado` y documento PDF del mismo paciente. Setea `entregado`, `delivered_at/by`, marca el documento como entregado y la versión entregada anterior del plan como `reemplazado`. Auditada (`deliver`). |
| `registrar_version_documento(p_patient_id uuid, p_document_type text, p_title text, p_document_date date, p_snapshot jsonb, p_previous_version_id uuid)` | admin, nutricionista asig | Crea la fila en `documents` con ruta generada en el servidor y `version_number` correlativo. Devuelve `id` y `storage_path`. Auditada (`register_document`). |

Posteriores (fuera de esta fase): `exportar_historia_clinica(p_patient_id uuid)` (T9.3, auditada `export`), importador (T9.2, solo admin).

Nota: este documento manda sobre `docs/plan/README.md` para el tipo de seguridad de cada RPC (ver lista de arriba).

---

## 8. Pruebas de permisos (pgTAP, `supabase/tests`)

Mínimo por tabla nueva (T1.3 y cada fase):
1. `anon` no ve ni escribe nada.
2. Usuario de otra organización: 0 filas en select; insert/update rechazados.
3. Nutricionista sin asignación: 0 filas del paciente no asignado.
4. Administrativo: 0 filas en todas las tablas clínicas y en `patient-files`.
5. Nadie puede `DELETE`; nadie puede modificar `audit_logs`.
6. Consulta o evaluación `finalizada` no se edita por update directo; sí por `corregir_registro` con motivo, y queda en `audit_logs`.
6b. `PATCH` directo (sin RPC) de `consultations.status = 'finalizada'`, `anthropometry_assessments.status = 'finalizada'`, `calculation_methods.status = 'aprobado'` o `nutrition_plan_versions.status = 'entregado'` → rechazado (`permission denied` por privilegio de columna). `INSERT` con esos estados → queda en el estado inicial.
6c. Transición inválida (ej. `finalizada → borrador`, `entregado → aprobado`) → rechazada incluso vía RPC. RPC de transición con usuario sin acceso al paciente (o no admin para métodos) → rechazada sin cambios.
7. Intento de mover una fila a otro paciente/organización falla.
8. Storage: ruta de otra organización o paciente no asignado → denegado.

---

## 9. Referencia ISO/IEC 27001:2022 (orientativa)

| Control (Anexo A) | Cómo se refleja aquí |
|---|---|
| 5.15 Control de acceso / 8.3 Restricción de acceso a la información | RLS por organización, rol y asignación; administrativo sin acceso clínico. |
| 5.18 Derechos de acceso | Altas por invitación; reasignaciones y cambios de rol solo por admin y auditados. |
| 8.2 Derechos de acceso privilegiados | `service_role` fuera del frontend; helpers `security definer` acotados en esquema privado. |
| 8.5 Autenticación segura | Supabase Auth sin registro público; MFA (TOTP) recomendado (T1.4). |
| 8.15 Registro (logging) | `audit_logs` inmutable con actor, fecha, motivo y cambios. |
| 5.34 Privacidad y protección de PII | Mínimo de datos en rutas y logs; carnet sin antecedentes por defecto; recursos sin datos de pacientes. |
| 8.13 Respaldo de la información | Backups de base y Storage por separado con prueba de restauración (T9.5). |
| 8.24 Uso de criptografía | TLS en tránsito y cifrado en reposo de Supabase; URLs firmadas de corta duración. |
