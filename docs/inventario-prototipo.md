# Inventario del prototipo actual (T0.1)

Fuente: código del repo en la rama `feature/fase-0-arquitectura` (páginas HTML, `assets/app.js`, `assets/supabase-config.js`, `supabase/migrations/20260915005329_create_consultorio_schema.sql`).
Las rutas del prototipo de este inventario son relativas a `legacy/` desde T1.1. Las referencias a Supabase describen el estado histórico.

Destinos: nombres **exactos** de [`diccionario-datos.md`](diccionario-datos.md) / [`erd.md`](erd.md). Se usa en T9.1 (exportador) y T9.2 (importador).
Estado: **propuesta para validar**. Este documento no contiene datos de pacientes: solo nombres de campos y claves técnicas.

## Leyenda

- **LS** = `localStorage` del navegador. **IDB** = IndexedDB del navegador. **SB** = tablas actuales de Supabase (las de la migración vieja, que en T1.3 pasan a `legacy_*`).
- Ruta jsonb: `patients.ficha_base->>'f_nombre'` = clave `f_nombre` dentro de la columna jsonb `ficha_base`.
- **Destino**: `tabla.columna` del modelo nuevo. "SISTEMA" = no se migra, se recalcula. "Descartar" = no se migra. "Decisión pendiente" = falta definir con el dueño / la profesional (se listan en la §9 y en [`plan/pendientes-profesional.md`](plan/pendientes-profesional.md) → "Preguntas abiertas de Fase 0").

---

## 1. Qué hay hoy (dos prototipos que comparten datos)

| Prototipo | Archivos | Persistencia | Modelo de paciente |
|---|---|---|---|
| **A · página única** | `consultorio.html` (script embebido, sin `app.js`). Es a donde lleva el botón "Ingresar" de la landing. | Solo LS (`consultorioPacientes`, `consultorioPacienteActivo`) + IDB `consultorioEstudios` (archivos de estudios). **No usa Supabase.** | v1: `{ id, nombre, ficha{21 campos f_*}, evolRows[], plan{fecha, excel} }` |
| **B · multipágina** | `ficha.html`, `evolucion.html`, `carnet.html`, `calendario.html` + páginas estáticas, todas con `assets/supabase-config.js` + `assets/app.js` | LS (`consultorioPacientes`, `consultorioPacienteActivo`, `consultorioEventos`) **+ sync a Supabase** | v2: `{ id, nombre, fichaBase{5}, consultas[], ficha, evolRows[], plan{} }` |

Ambos usan **la misma clave** `consultorioPacientes`. `app.js` → `migratePatient()` convierte v1 en v2 al leer: copia 5 campos a `fichaBase`, parte `f_nombre` en nombre/apellido por el primer espacio, y mueve los campos de consulta que hubiera en `ficha` a una primera consulta. Un mismo navegador puede tener datos en formato v1 y v2 mezclados.

Constantes de `assets/app.js`:

| Constante | Clave LS | Contenido |
|---|---|---|
| `PATIENTS_KEY` | `consultorioPacientes` | Array de pacientes (v1 o v2) |
| `ACTIVE_KEY` | `consultorioPacienteActivo` | Id del paciente seleccionado (texto) |
| `EVENTS_KEY` | `consultorioEventos` | Array de eventos de calendario |

En `consultorio.html` la clave activa se llama `ACTIVE_PATIENT_KEY` (mismo valor `consultorioPacienteActivo`). IDB: base `consultorioEstudios`, store `files` (keyPath `id`, índice `patientId`).

---

## 2. Cómo funciona hoy la persistencia y el sync (`assets/app.js`)

1. **Arranque (`start` → `loadRemoteData`)**: si hay URL y anon key, hace 4 `GET` a PostgREST **con la anon key como `Authorization`, sin login**: `patients`, `consultations`, `evolution_rows`, `events`, **todas las filas de todos los pacientes**. Reconstruye el array de pacientes y **sobrescribe** LS. Si Supabase falla, sigue con lo que haya en LS (`console.error`).
2. **`seed()`**: si no hay pacientes, crea un paciente demo con id de texto fijo (`demo-…`) y lo sincroniza → puede existir en la base de la nube. Excluirlo en la importación.
3. **Guardar paciente (`savePatients` → `syncPatientToSupabase`)**: escribe LS y, en segundo plano, para el paciente activo:
   - `POST patients?on_conflict=id` con `Prefer: resolution=merge-duplicates` (upsert de `id`, `name`, `ficha_base`, `ficha`, `plan`).
   - `DELETE consultations?patient_id=eq.<id>` y luego `POST` de **todas** sus consultas (`data` = objeto completo de la consulta).
   - `DELETE evolution_rows?patient_id=eq.<id>` y `POST` solo de las filas manuales (`source !== 'consulta'`).
4. **Guardar eventos (`saveEvents` → `syncEventsToSupabase`)**: `DELETE events?id=not.is.null` (**borra todos los eventos**) y vuelve a insertar el array local completo.
5. Errores de sync: solo `console.error`, sin reintento ni aviso a la usuaria.

Consecuencias relevantes para la migración:
- **Último que escribe gana**: dos navegadores con LS distintos se pisan; el borrado + reinserción no es transaccional (si falla el `POST` después del `DELETE`, se pierden las consultas o eventos de la nube).
- LS puede tener datos que nunca llegaron a la nube (sync fallido) y la nube puede tener datos que no están en un LS dado.
- Los estudios (IDB) y todo lo cargado en `consultorio.html` **solo existen en el navegador** donde se cargaron.
- `patient.ficha` es una copia redundante (`fichaBase` + última consulta). No es fuente de verdad.
- Ids: pacientes, consultas y eventos = `Date.now().toString()`; filas de evolución = `<patientId>-evol-<índice>-<timestamp>`; estudios = `<patientId>-<timestamp>-<aleatorio>`.

---

## 3. RIESGO ACTUAL

> Hoy cualquier persona que tenga la URL del proyecto y la anon key puede **leer, modificar y borrar** todos los datos de pacientes y turnos, sin iniciar sesión.

- La migración `20260915005329_create_consultorio_schema.sql` habilita RLS, pero crea en `patients`, `consultations`, `evolution_rows` y `events` políticas `for all to anon, authenticated using (true) with check (true)` y otorga `select, insert, update, delete` a `anon`. Con esas políticas la RLS no protege nada.
- `assets/supabase-config.js` (versionado en git desde el commit que agregó Supabase) contiene la URL del proyecto y la **anon key** en texto plano, y se sirve a cualquier visitante. La anon key es pública por diseño; el problema es la combinación con las políticas abiertas. Como está en el historial de git, borrarla del archivo no alcanza: hay que **rotarla** (T9.4).
- El propio cliente lee todas las filas de todos los pacientes (§2.1) y borra/reinserta en bloque: no hay autenticación, organización ni asignación.
- Hay `vercel.json`: si el prototipo está publicado, la key y el acceso abierto están expuestos en internet.
- Dependencias de CDN sin control de integridad en `Template.html` (Chart.js) y en el archivo local de planes (html2pdf).
- **Corrección prevista**: T1.3 elimina las políticas `using (true)` y los `grant` a `anon`, y renombra las tablas viejas a `legacy_*` sin acceso (ver Pregunta abierta en `pendientes-profesional.md`). T9.4 rota la anon key y retira las tablas.
- **Recomendación** (decisión del dueño, fuera del alcance de Fase 0): si la base de la nube tiene datos reales, aplicar ya un hotfix que revoque `anon` y borre esas políticas, **después** de exportar un respaldo (T9.1).

---

## 4. Esquema Supabase actual → modelo nuevo

| Tabla vieja | Columna | Tipo | Destino |
|---|---|---|---|
| `patients` | `id` | text | Se genera `patients.id` (uuid) nuevo; el id viejo solo vive en la tabla de correspondencia del importador (§8). |
| | `name` | text | Descartar (se deriva de `ficha_base`). Solo se usa si `ficha_base` está vacío, separando nombre/apellido con revisión manual. |
| | `ficha_base` | jsonb | Ver §5.1 (ficha base). |
| | `ficha` | jsonb | Descartar: copia de `ficha_base` + última consulta. Excepción: si el paciente viene en formato v1 sin consultas, es la única fuente (ver §5.7). |
| | `plan` | jsonb | Ver §5.1 (plan entregado) y §5.6. |
| | `created_at` / `updated_at` | timestamptz | Descartar como columnas (las nuevas son SISTEMA). Se usan para resolver conflictos LS vs SB y quedan en el registro de importación. |
| `consultations` | `id` | text | Nuevo `consultations.id` (uuid) + correspondencia. |
| | `patient_id` | text | `consultations.patient_id` (uuid mapeado). |
| | `consultation_date` | date | `consultations.consultation_at` (ver §8 fechas). |
| | `data` | jsonb | Ver §5.1 (campos de consulta). |
| `evolution_rows` | `id`, `patient_id`, `row_order`, `data` | text, text, int, jsonb | Ver §5.2. La tabla desaparece: Evolución es vista sobre consultas y mediciones. |
| `events` | todas | — | Ver §5.4 → `appointments`. |

---

## 5. Inventario por pantalla

### 5.1 `ficha.html` (prototipo B)

**Ficha base** — LS `consultorioPacientes[].fichaBase.<campo>`; SB `patients.ficha_base->>'<campo>'`.

| Campo UI | Clave | Tipo en prototipo | Destino | Transformación / nota |
|---|---|---|---|---|
| Nombre | `f_nombre` | texto | `patients.first_name` | En datos v1 el campo traía nombre y apellido juntos; `migratePatient` corta en el primer espacio → revisar nombres compuestos. |
| Apellido | `f_apellido` | texto | `patients.last_name` | Obligatorio en el modelo nuevo: si está vacío, el importador lo marca para completar. |
| Teléfono | `f_telefono` | texto | `patients.phone` | Sin normalizar. |
| Sexo | `f_sexo` | `Femenino` / `Masculino` / `Otro` / vacío | `clinical_histories.sex` | Decisión pendiente: valores finales del catálogo (pantallas propone `femenino` / `masculino` / `no corresponde`; "Otro" no tiene equivalente). |
| Fecha de nacimiento | `f_fnac` | `AAAA-MM-DD` | `patients.birth_date` | Obligatorio en el modelo nuevo: sin fecha → fila bloqueada para completar. |
| Edad actual | `#f_edad` (solo lectura) | calculado | SISTEMA (`edad_en_fecha`) | No se guarda. |

**Plan de alimentación entregado** — LS `consultorioPacientes[].plan.<campo>`; SB `patients.plan->>'<campo>'`. Es un único plan por paciente, se sobrescribe al guardar.

| Campo UI | Clave | Tipo | Destino | Nota |
|---|---|---|---|---|
| Calorías indicadas (kcal) | `plan_calorias` | número como texto | `nutrition_plan_versions.energy_kcal_day` | Se crea `nutrition_plans` (+ `title` generado por el importador) y una versión. Estado de la versión importada: decisión pendiente (`entregado` exige `delivered_document_id` y no hay PDF). |
| Tipo de plan | `plan_tipo` | `Hipocalorico` / `Normocalorico` / `Hipercalorico` / `Cetogenico` / `Vegetariano` / `Vegano` / `Sin TACC` / `Otro` | `nutrition_plan_versions.objective` (propuesta) | No hay columna de "tipo". Decisión pendiente. |
| Observación breve | `plan_observacion` | texto | `nutrition_plan_versions.indications` (propuesta) | Decisión pendiente. |
| (fecha del plan) | — | — | `nutrition_plan_versions.plan_date` | Este formulario no guarda fecha: usar `plan.fecha` si existe (§5.6) o la fecha de la última consulta; si no hay ninguna, se pide. |

**Consulta** — LS `consultorioPacientes[].consultas[].<campo>`; SB `consultations.data->>'<campo>'` (y `consultations.consultation_date`). Todos los valores son texto (valor crudo del `input`), vacío = `''`.

| Campo UI | Clave | Tipo / unidad prototipo | Destino | Transformación / nota |
|---|---|---|---|---|
| Fecha de consulta | `f_fecha_consulta` | `AAAA-MM-DD` | `consultations.consultation_at`; también `body_measurements.measured_on` y `bioimpedance_assessments.measured_on` | Sin hora: ver §8. |
| Peso actual (kg) | `f_peso_hab` | kg, texto | `body_measurements.weight_kg` | **Ojo semántico**: en datos v1 (`consultorio.html`) `f_peso_hab` era "peso **habitual**" y el peso actual era `f_peso_act` (§5.7). |
| Talla actual (m) | `f_talla_hab` | **metros**, texto | `body_measurements.height_cm` | **× 100** (el modelo nuevo guarda cm). Misma ambigüedad habitual/actual que el peso en v1. |
| IMC | `#f_imc` | calculado con talla en m | SISTEMA `body_measurements.bmi` | No se migra. |
| % grasa | `f_grasa` | % | `bioimpedance_assessments.body_fat_pct` | El prototipo no registra equipo: `device_model` es obligatorio → decisión pendiente (valor "no registrado" o dejar sin migrar). `bioimpedance_assessments.weight_kg` (obligatorio) = peso de la misma consulta; sin peso, no se crea la fila. ⚠️ Pendiente profesional (#4) |
| % músculo | `f_musculo` | % | `bioimpedance_assessments.skeletal_muscle_pct` | `muscle_mass_kg` queda `null`. ⚠️ Pendiente profesional (#4) |
| Grasa visceral | `f_visceral` | nivel | `bioimpedance_assessments.visceral_fat_level` | Tal cual, sin conversión. |
| Cintura (cm) | `f_cintura` | cm | `body_measurements.waist_cm` | |
| Adherencia 1–10 | `f_adherencia` | entero como texto | `consultations.adherence` | Texto `"<n>/10"`. |
| Motivo de consulta | `f_motivo` | texto | `consultations.reason` | El de la primera consulta además puede inicializar `clinical_histories.consultation_reason` (decisión pendiente). |
| Antecedentes / diagnósticos | `f_antecedentes` | texto libre | `clinical_histories.observations` (propuesta, con prefijo "Antecedentes importados:") | **No** se estructura automáticamente en `patient_conditions` / `family_histories` (no inferir). La profesional lo pasa a mano. Decisión pendiente. |
| Medicación y suplementos | `f_medicacion` | texto libre | `consultations.changes` (propuesta) | Mezcla medicación y suplementos sin dosis estructurada: no se crean filas en `medications` / `supplements` automáticamente. Decisión pendiente. |
| Laboratorios / estudios relevantes | `f_labs` | texto libre | `consultations.observations` (propuesta, con prefijo) | No hay valores estructurados: no se crean `laboratory_studies` / `laboratory_results`. Decisión pendiente. |
| Síntomas / observaciones clínicas | `f_sintomas` | texto | `consultations.symptoms` | |
| Actividad física | `f_actividad` | texto | `consultations.changes` (propuesta, prefijo "Actividad:") | Alternativa: `dietary_assessments.activity_frequency`. Decisión pendiente. |
| Hambre / saciedad | `f_hambre` | texto | `consultations.symptoms` (propuesta, prefijo "Hambre/saciedad:") | Decisión pendiente. |
| Objetivo / conducta acordada | `f_objetivo` | texto | `consultations.indications` | No se crean `clinical_goals` automáticamente (requieren indicador, unidad y valor). |
| Observaciones de esta consulta | `f_observaciones` | texto | `consultations.observations` | |
| Req. basal kcal | `f_basal` | kcal (solo se carga desde Evolución) | Sin destino directo → `consultations.requirements_notes` (propuesta, "Req. basal: n kcal") | Requerimiento basal ≠ VCT: **no** va a `energy_kcal_day`. Decisión pendiente. |
| — | `id` | texto | nuevo uuid + correspondencia | |
| — | `createdAt`, `updatedAt` | ISO | Descartar (registro de importación) | `created_at` del modelo nuevo es la fecha de carga real (importación). |

Columnas del modelo nuevo sin origen en el prototipo, que completa el importador: `consultations.consultation_type` (`primera` para la más antigua, `control` el resto), `consultations.professional_id` y `patients.responsible_professional_id` (la profesional que elige el admin al importar), `consultations.status` (decisión pendiente: `finalizada` o `borrador`), `patients.status` = `activo`.

Elementos solo de vista (no se migran): pestañas de consultas (`#consultaTabs`), historial (`#consultasHistorial`), selector de paciente (`#patientFilter`).

### 5.2 `evolucion.html` (prototipo B)

La tabla mezcla dos fuentes:
- Filas `source: 'consulta'`: se arman en memoria desde `consultas[]` (`consultaToEvolutionRow`). Editarlas modifica la consulta (`syncEvolutionRowToConsulta`). **No** se guardan en `evolution_rows`. Destino: el de §5.1.
- Filas manuales: LS `consultorioPacientes[].evolRows[]`; SB `evolution_rows.data` (orden en `evolution_rows.row_order`). Vienen sobre todo de datos v1; en la versión actual "Agregar" crea una consulta.

| Columna UI | Clave en `evolution_rows.data` | Destino |
|---|---|---|
| Fecha | `fecha` | Nueva `consultations` (`consultation_type` = `control`) con `consultation_at` = fecha; `measured_on` de las mediciones |
| Peso kg | `peso` | `body_measurements.weight_kg` |
| Talla m | `talla` | `body_measurements.height_cm` (× 100). Ojo: la UI rellena la talla vacía con la de la fila anterior y la guarda → la talla importada puede no haber sido medida ese día (marcar para revisión). |
| IMC, Cambio kg | — (calculados) | SISTEMA (`imc`, `delta_abs`) |
| % grasa / % músculo / Grasa visceral | `grasa` / `musculo` / `visceral` | `bioimpedance_assessments.body_fat_pct` / `skeletal_muscle_pct` / `visceral_fat_level` (mismas reglas que §5.1) |
| Req. basal kcal | `basal` | `consultations.requirements_notes` (igual que `f_basal`) |
| Adherencia 1–10 | `adherencia` | `consultations.adherence` |
| Hambre | `hambre` | `consultations.symptoms` (prefijo) |
| Actividad física | `actividad` | `consultations.changes` (prefijo) |
| Cambios medic./supl. | `medic` | `consultations.changes` |
| Observaciones | `obs` | `consultations.observations` |
| — | `id`, `source`, `consultaId` | Descartar (correspondencia) |

Deduplicar: si una fila manual tiene la misma fecha que una consulta del mismo paciente, no crear otra consulta; mostrar el conflicto en la vista previa del importador. Filas totalmente vacías (la UI crea una en blanco por defecto) → descartar.

Botón "Crear consulta desde última ficha": lee `ficha.f_fecha_eval`, `f_peso_act`, `f_talla_act` (claves v1) con respaldo en `f_fecha_consulta`, `f_peso_hab`, `f_talla_hab`.

### 5.3 `carnet.html` (prototipo B)

Sin datos propios: lee las mismas filas que Evolución. El "Resumen para WhatsApp" es texto generado en el momento y copiado al portapapeles; no se persiste. Destino: descartar (en el modelo nuevo el carnet es un PDF en `documents` con `document_type` = `carnet` y `snapshot`).

### 5.4 `calendario.html` (prototipo B)

LS `consultorioEventos[]`; SB `events`.

| Campo UI | LS | SB | Destino | Nota |
|---|---|---|---|---|
| Título | `title` | `events.title` | `appointments.notes` (propuesta) | No hay columna de título. `appointments.notes` es **administrativa** (la ve el rol `administrativo`): revisar que no tenga datos clínicos. |
| Paciente | `patientId` | `events.patient_id` | `appointments.patient_id` | En el modelo nuevo es **obligatorio**: eventos sin paciente → sin destino / decisión pendiente. |
| Link | `link` | `events.link` | Sin columna → `appointments.notes` o descartar | Decisión pendiente. |
| Fecha de inicio | `start` (`AAAA-MM-DDTHH:mm`, sin zona) | `events.start_at` | `appointments.starts_at` | Ver §8: posible corrimiento de 3 h en lo guardado en SB. |
| Duración (min) | `duration` | `events.duration_minutes` | SISTEMA (`ends_at − starts_at`) | Se usa para validar `ends_at`. |
| Fecha de fin | `end` | `events.end_at` | `appointments.ends_at` | |
| Descripción | `description` | `events.description` | `appointments.notes` | Misma advertencia que Título. |
| — | `id`, `createdAt` | `events.id`, `created_at` | Descartar (correspondencia) | |

Sin origen en el prototipo: `appointments.professional_id` (la elige el admin), `appointments.appointment_type` (propuesta `otro`), `appointments.status` (propuesta: `realizado` si ya pasó, `programado` si es futuro; decisión pendiente). Eventos superpuestos de la misma profesional chocan con la restricción de exclusión → el importador los informa.

### 5.5 `antropometria.html`, `estudios.html`, `planes.html`, `intercambios.html`, `menus.html`, `recetas.html`, `biblioteca.html` (prototipo B)

| Página | Qué tiene | Persistencia | Destino |
|---|---|---|---|
| `antropometria.html` | 3 inputs sueltos (cintura cm, % grasa, % músculo) + botón sin acción | Ninguna | Nada que migrar. Conceptualmente: `body_measurements.waist_cm`, `bioimpedance_assessments.*`, o `anthropometry_measurements` (ISAK). |
| `estudios.html` | Zona de arrastre y tabla vacía; el `input file` no está conectado | Ninguna (los estudios reales están en `consultorio.html`, §5.7) | Nada que migrar desde esta página. |
| `planes.html` | 2 filas fijas de ejemplo (plan base 1200 y 1600 kcal, sin contenido) | Ninguna (HTML fijo) | Descartar. Los planes base reales se cargan en `meal_templates` (T8.3). |
| `intercambios.html` | Fecha de actualización + link al Excel; botón sin acción | Ninguna (los datos reales están en `consultorio.html`, §5.6) | Nada que migrar desde esta página. |
| `menus.html`, `recetas.html`, `biblioteca.html` | Título y botón "Nuevo …" | Ninguna | Nada que migrar. Destinos futuros: `weekly_menus`, `recipes`, `library_resources`. |

### 5.6 `consultorio.html` · Intercambios + plan (prototipo A)

LS `consultorioPacientes[].plan`; como `app.js` conserva `plan`, también puede estar en SB `patients.plan`.

| Campo UI | Clave | Destino | Nota |
|---|---|---|---|
| Última actualización | `plan.fecha` (`AAAA-MM-DD`) | `nutrition_plan_versions.plan_date` | |
| Hipervínculo al Excel | `plan.excel` (URL o ruta relativa tipo `planes/<archivo>.xlsx`) | `nutrition_plan_versions.exchanges_distribution` (propuesta: texto con el link) | Las rutas relativas no apuntan a ningún archivo del repo: el Excel original no se migra solo. Si la profesional lo tiene, se sube como `documents` (`document_type` = `intercambios`) y se enlaza con `exchanges_document_id`. Decisión pendiente. |

Si un paciente tiene `plan` con claves de §5.1 y de §5.6 a la vez, se arma **una** versión con ambas.

### 5.7 `consultorio.html` · Ficha, Evolución, Carnet y Estudios (prototipo A, formato v1)

**Ficha v1** — LS `consultorioPacientes[].ficha.<id>` (y SB `patients.ficha` si el paciente pasó por `app.js`).

| Campo UI | Clave | Destino | Nota |
|---|---|---|---|
| Nombre y apellido | `f_nombre` | `patients.first_name` + `patients.last_name` | Separación con revisión manual (no confiar en el primer espacio). |
| Fecha nacimiento | `f_fnac` | `patients.birth_date` | |
| Edad | `#f_edad` | SISTEMA | |
| Teléfono | `f_telefono` | `patients.phone` | |
| Sexo | `f_sexo` | `clinical_histories.sex` | Igual que §5.1. |
| Talla habitual (m) | `f_talla_hab` | Sin destino propio → `clinical_histories.observations` (propuesta) | **No** es una medición. Pero `migratePatient` la copia a la consulta como "Talla actual": decidir en el importador si se usa como medición o no. Decisión pendiente. |
| Peso habitual (kg) | `f_peso_hab` | Sin destino propio → `clinical_histories.observations` (propuesta) | Igual que la talla habitual. Decisión pendiente. |
| Motivo de consulta | `f_motivo` | `clinical_histories.consultation_reason` | |
| Antecedentes / diagnósticos | `f_antecedentes` | `clinical_histories.observations` (propuesta) | Igual que §5.1. |
| Medicación y suplementos | `f_medicacion` | `consultations.changes` de la consulta creada (propuesta) | Igual que §5.1. |
| Laboratorios / estudios relevantes | `f_labs` | `consultations.observations` (propuesta) | Igual que §5.1. |
| Síntomas / observaciones clínicas | `f_sintomas` | `consultations.symptoms` | |
| Fecha (evaluación) | `f_fecha_eval` | `consultations.consultation_at`, `body_measurements.measured_on` | Si está vacía, `migratePatient` usa la fecha de hoy → **error**: el importador debe dejarla para completar, no inventar la fecha. |
| Peso actual (kg) | `f_peso_act` | `body_measurements.weight_kg` | |
| Talla actual (m) | `f_talla_act` | `body_measurements.height_cm` (× 100) | |
| IMC | `#f_imc` | SISTEMA | |
| Actividad física | `f_actividad` | `consultations.changes` (propuesta) | |
| Objetivo | `f_objetivo` | `consultations.indications` | |
| % grasa / % músculo / Grasa visceral | `f_grasa` / `f_musculo` / `f_visceral` | `bioimpedance_assessments.*` | Igual que §5.1. ⚠️ Pendiente profesional (#4) |
| Cintura (cm) | `f_cintura` | `body_measurements.waist_cm` | |
| Dato opcional | `f_opcional` | `consultations.observations` (propuesta) | Contenido libre sin significado definido. Decisión pendiente. |

Nota: `migratePatient` (prototipo B) **no** copia `f_fecha_eval`, `f_peso_act`, `f_talla_act` ni `f_opcional` a la consulta (no están en `consultaFields`). Para pacientes v1 el importador debe leer `patients.ficha` / LS `ficha` directamente, no la consulta derivada.

**Evolución v1** — LS `consultorioPacientes[].evolRows[]` con las mismas claves que §5.2. En `consultorio.html` las filas se guardan **solo al tocar "Guardar ficha"** (lo editado y no guardado se pierde). Mismo destino que §5.2.

**Carnet v1**: vista + resumen de texto. Descartar.

**Estudios v1** — IDB `consultorioEstudios` / store `files`:

| Campo | Clave | Destino | Nota |
|---|---|---|---|
| Archivo (binario) | `file` (Blob) | Objeto en Storage `patient-files`, ruta `{organization_id}/{patient_id}/{document_id}.{ext}` | Se sube con la RPC `registrar_version_documento`. |
| Nombre | `name` | `documents.title` | El nombre de archivo puede contener el nombre del paciente: va solo a `title`, **nunca** a la ruta. |
| Formato | `type` (MIME o `'Archivo'`) | `documents.mime_type` | Solo PDF/JPG/PNG permitidos (propuesta): otros formatos (Word, Excel) → decisión pendiente. |
| Tamaño | `size` | `documents.size_bytes` | Límite propuesto 10 MB. |
| Fecha de carga | `createdAt` | `documents.document_date` (propuesta) | Es fecha de carga, no fecha clínica: la profesional la puede corregir. `document_type` = `estudio`. |
| Paciente | `patientId` | `documents.patient_id` (mapeado) | |
| — | `id` | Descartar | |

No se crean `laboratory_studies` ni resultados: los valores no existen estructurados.

### 5.8 Otras páginas y archivos

| Archivo | Qué es | Datos | Destino |
|---|---|---|---|
| `index.html` + `assets/landing.js` / `landing.css` | Landing pública: textos fijos, tarjetas animadas, contacto por `mailto:`, botón "Ingresar" → `consultorio.html` | Ninguno | Fuera de la app privada (decisión abierta sobre la landing). Nada que migrar. |
| `Template.html` | Plantilla de presentación semanal de otro negocio (gráficos con Chart.js desde CDN, tablas con datos fijos de ejemplo). No tiene relación con el consultorio. | No usa LS ni Supabase | Descartar. Recomendación: sacarlo del repo (decisión del dueño). |
| `assets/supabase-config.js` | URL del proyecto + anon key | — | Se reemplaza por variables `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (`.env`, fuera de git). Key a rotar (T9.4). |
| `assets/*.css` | Estilos del prototipo | — | No se arrastran (ver `diseno.md`). |
| Archivo local de planes base (no versionado) | HTML con un plan de alimentación personalizado de una persona real | Contenido fijo (ver abajo) | Ver abajo. |

**Archivo local de planes base (no versionado)** — solo estructura, sin contenido:
- Encabezado con datos de la profesional (nombre, credenciales, red social) y título "plan de alimentación personalizado".
- Secciones por comida con horario sugerido: desayuno, colaciones, almuerzo/cena, merienda. Cada una con opciones numeradas (listas de alimentos/preparaciones).
- En almuerzo/cena, bloques por grupo con porciones: proteínas, carbohidratos, vegetales.
- Nota final y pie; botón "Descargar PDF" que usa html2pdf desde un CDN. Sin persistencia ni conexión a datos.

Destino: como **plantilla** genérica → `meal_templates` (+ documento en `org-resources`) o `weekly_menus` / `weekly_menu_items` (`meal_type` ∈ `desayuno`, `almuerzo`, `merienda`, `cena`, `colacion`), **solo después de anonimizarlo** (regla T8.6). Como plan de un paciente → `nutrition_plan_versions.food_guide` / `complementary_menu` o un PDF en `documents`, y solo en producción. Hoy no está en git: **no debe agregarse nunca** (recomendación: sumarlo a `.gitignore`).

---

## 6. Campos que hoy no se persisten pero conviene saber

- Selección de paciente activo (`consultorioPacienteActivo`): estado de UI. Descartar. En el modelo nuevo no se guarda nada clínico en `localStorage`.
- Buscador de pacientes (`#patientSearch`), filtros, pestañas: UI.
- Resumen de WhatsApp: texto generado.

---

## 7. Resumen de destino por tabla nueva

| Tabla nueva | Se alimenta de |
|---|---|
| `patients` | `fichaBase` / `ficha` (v1): nombre, apellido, nacimiento, teléfono |
| `clinical_histories` | sexo; motivo (v1); antecedentes y peso/talla habitual como observaciones (propuesta) |
| `consultations` | `consultas[]` / `consultations.data`; filas manuales de evolución; ficha v1 |
| `body_measurements` | peso, talla (m → cm), cintura |
| `bioimpedance_assessments` | % grasa, % músculo, nivel visceral (+ peso de la consulta) |
| `nutrition_plans` / `nutrition_plan_versions` | `plan` (calorías, tipo, observación, fecha, link Excel) |
| `documents` + Storage `patient-files` | IDB `consultorioEstudios` |
| `appointments` | `consultorioEventos` / `events` |
| Sin origen en el prototipo | `organizations`, `profiles`, `organization_members`, `patient_assignments`, `patient_conditions`, `family_histories`, `medications`, `supplements`, `dietary_assessments`, `clinical_goals`, `anthropometry_*`, `calculation_methods`, `laboratory_*`, `meal_templates`, `weekly_menus`, `recipes`, `library_resources`, `audit_logs` |

---

## 8. Notas para la migración de datos (Fase 9)

**Orden de fuentes**
1. Antes de T1.3 (y antes de cualquier hotfix), exportar las 4 tablas viejas a JSON (T9.1). El JSON contiene datos reales: **nunca** entra al repo ni a seeds/tests.
2. En cada navegador que usó el sistema, exportar LS (`consultorioPacientes`, `consultorioEventos`) e IDB (`consultorioEstudios`). Son las únicas copias de los estudios y de lo cargado en `consultorio.html`.
3. Unificar: por paciente/consulta/evento con el mismo id viejo, gana el `updatedAt`/`updated_at` más reciente; diferencias se muestran en la vista previa. Excluir el paciente demo (`demo-…`).

**Ids texto → uuid**
- Todo registro nuevo recibe `gen_random_uuid()`. El id viejo **no** se guarda en las tablas nuevas.
- El importador arma una tabla de correspondencia (`legacy_id → uuid`) en memoria / en el JSON de resultado, para resolver referencias (`consultations.patient_id`, `events.patient_id`, `files.patientId`) y para reintentos idempotentes.
- Los ids viejos son `Date.now()` o compuestos y no son únicos entre navegadores distintos: la clave de deduplicación es `(id paciente viejo, id registro viejo)` + comparación de contenido.

**Unidades y formatos**
- Talla: el prototipo guarda **metros** (IMC = peso / talla²); el modelo nuevo **centímetros** → `height_cm = talla × 100`. Esta conversión es explícita del importador (no una conversión silenciosa de fórmula). Valores ambiguos (ej. > 3, que parecen ya estar en cm) → marcar para revisión, no adivinar.
- Números: vienen como texto del `input` (punto decimal; puede haber coma si se pegó). Parsear; `''` → `NULL`, **nunca 0**. Negativos o 0 → fila marcada (los `check` del modelo nuevo los rechazarían).
- % grasa / % músculo: verificar rango 0–100.
- Adherencia: número 1–10 → texto `"n/10"` en `consultations.adherence`.
- Fechas sin hora (`AAAA-MM-DD`) → `date` directo para `measured_on`, `birth_date`, `plan_date`. Para `consultations.consultation_at` (timestamptz) se propone la fecha a las 12:00 `America/Argentina/Buenos_Aires`, para que ningún cambio de zona la mueva de día (decisión pendiente).
- Eventos: `start`/`end` se generan como `AAAA-MM-DDTHH:mm` **sin zona**. En LS representan hora local de Argentina. Al insertarse en `events.start_at` (timestamptz), Postgres los interpreta en la zona de la sesión (UTC en Supabase) → lo guardado en la nube puede estar **corrido 3 horas**. Reinterpretar como hora de pared de Argentina y validar con la profesional sobre un par de turnos conocidos antes de importar.
- Texto libre (antecedentes, medicación, laboratorios): se copia literal, con prefijo de origen; **no** se interpreta ni se estructura automáticamente (no inferir diagnósticos ni dosis).

**Reglas del modelo nuevo que el prototipo no cumple**
- Obligatorios sin dato en el prototipo: `patients.last_name`, `patients.birth_date`, `patients.responsible_professional_id`, `appointments.patient_id`, `bioimpedance_assessments.device_model` / `weight_kg`. El importador no inventa valores: bloquea la fila o pide completar (vista previa + registro de errores, T9.2).
- Peso habitual / talla habitual de v1 no son mediciones (§5.7).
- Fecha de consulta faltante: `migratePatient` usa "hoy"; el importador debe tratarla como faltante.
- Estado de consultas importadas (`finalizada` o `borrador`) y de versiones de plan importadas: decisión pendiente. Como el trigger `private.enforce_state_transition()` fuerza `borrador` al insertar, si se decide `finalizada` el importador inserta en `borrador` y luego llama a `finalizar_consulta` (ver `permisos.md` §3.1).
- Todo lo importado queda en `audit_logs` con `actor_id = null` (proceso de sistema) y motivo "importación del prototipo".

**Después de importar**
- Verificar conteos por paciente (consultas, mediciones, eventos, documentos) contra el JSON exportado.
- Retirar tablas `legacy_*` y rotar la anon key (T9.4). Borrar LS/IDB de los navegadores usados (instructivo para la profesional).

---

## 9. Decisiones pendientes de este inventario

Se consolidan en [`plan/pendientes-profesional.md`](plan/pendientes-profesional.md) → "Preguntas abiertas de Fase 0" (sección inventario). Resumen: catálogo de `sex`; destino de antecedentes / medicación / laboratorios / actividad / hambre / requerimiento basal / dato opcional en texto libre; uso de peso y talla habituales de v1; `device_model` para Omron sin modelo registrado; estado de consultas y planes importados; eventos sin paciente y destino de título/link; hora de `consultation_at`; formatos de archivo de estudios fuera de PDF/JPG/PNG.
