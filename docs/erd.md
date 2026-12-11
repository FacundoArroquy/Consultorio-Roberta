# ERD — Consultorio NutriFree (T0.2)

Fuente: `Prompt_maestro_Consultorio_NutriFree.pdf` v1.0 §16 (modelo relacional y permisos), §03–§15 (campos por vista) y `docs/plan/`.
Estado: **propuesta para validar** con el dueño y la profesional antes de la Fase 1. Nada de esto está implementado todavía.

Documentos relacionados:
- [`diccionario-datos.md`](diccionario-datos.md): columnas completas, tipos, unidades, INGRESO/SISTEMA.
- [`permisos.md`](permisos.md): roles, RLS, Storage, helpers y RPCs.

Los diagramas muestran claves y columnas representativas. El detalle completo de cada tabla está en el diccionario.

---

## 1. Convenciones

| Tema | Regla |
|---|---|
| Esquema | Tablas de negocio en `public` (expuestas por PostgREST, siempre con RLS). Helpers `SECURITY DEFINER` y triggers en el esquema `private` (no expuesto). |
| Nombres | Tablas en inglés, plural, `snake_case`. Valores de estado/catálogo en español sin tildes (`borrador`, `finalizada`, `pendiente_revision`), alineados con `docs/plan/`. |
| PK | `id uuid primary key default gen_random_uuid()`. Nunca DNI, nombre ni email como clave. Excepción: `profiles.id` = `auth.users.id`. |
| `organization_id` | En **toda** tabla de negocio (`uuid not null`, FK a `organizations`). Excepciones: `organizations` (es la raíz) y `profiles` (un usuario puede pertenecer a más de una organización). |
| `patient_id` | En **toda** tabla clínica (`uuid not null`), aunque se pueda deducir por la consulta o el estudio padre. Permite una sola regla RLS (`can_access_patient(patient_id)`) sin joins. |
| Integridad cruzada | FKs compuestas para impedir mezclar organizaciones o pacientes: `patients` tiene `unique (organization_id, id)` y cada tabla clínica referencia `(organization_id, patient_id) → patients (organization_id, id)`. Los hijos de una consulta/estudio/evaluación referencian `(patient_id, <padre>_id) → <padre> (patient_id, id)`. En Mermaid se dibujan como FK simples. |
| Auditoría de fila | `created_at timestamptz not null default now()`, `created_by uuid` (FK `profiles`), `updated_at timestamptz`, `updated_by uuid`. Los completa el trigger `private.set_audit_columns()`, nunca el cliente. |
| Archivado | `archived_at timestamptz null`. Archivar = setear la fecha; restaurar = volver a `null`. **No hay borrado físico** de datos de negocio (ver `permisos.md`). Quién archivó queda en `audit_logs`. |
| Fecha clínica vs fecha de carga | La fecha en que ocurrió el hecho clínico es una columna propia (`consultation_at`, `measured_on`, `assessed_on`, `extracted_on`, `defined_on`, `plan_date`…). `created_at` es solo la fecha de carga. Las vistas y gráficos ordenan por la fecha clínica. |
| JSONB | Solo para metadatos o snapshots: `calc_snapshot` (método y versión usados para derivados), `inputs_snapshot` (entradas de una fórmula), `snapshot` de documentos entregados, `old_values/new_values` de auditoría, configuración (`report_header`, `working_hours`, `bioimpedance_devices`). **Nunca** para datos clínicos estructurados (mediciones, antecedentes, resultados de laboratorio, requerimientos). |
| Valores derivados | Columnas marcadas **SISTEMA** (IMC, ICC, Σ6, Σ8, masa grasa Omron, g/kg, % energético, edad a la fecha). Las calcula un trigger `BEFORE INSERT OR UPDATE` en Postgres (espejo del paquete `clinical-calculations`), nunca el cliente. Guardan en `calc_snapshot` el `calculation_methods.code` + `version` usados. No se usan columnas `GENERATED`: el trigger permite escribir `calc_snapshot` y chequear que el método esté `aprobado`. Si falta un dato o es inválido (talla 0, negativos, referencia 0, pliegue faltante) el derivado queda `NULL`, nunca 0. |
| Precisión | Se guarda la precisión original (`numeric` sin escala fija). El redondeo es solo de presentación (§10: peso, talla, perímetros, pliegues, IMC a 1 decimal; ICC a 2; composición kg hasta 2; laboratorio según informe). |
| Estados protegidos | `finalizada` (consultas y antropometría), `aprobado` (métodos) y `entregado` (planes) solo los fija la RPC `SECURITY DEFINER` correspondiente. `authenticated` no tiene `UPDATE` sobre `status` ni columnas de cierre (privilegios por columna) y el trigger `private.enforce_state_transition()` valida la máquina de estados y deja el registro cerrado en solo lectura salvo `corregir_registro` (ver `permisos.md` §3.1). |
| Enumeraciones | `text` + `check (... in (...))` en lugar de tipos `enum` de Postgres, para poder ampliar catálogos con una migración simple. |
| Historial | Cambios de medicación/suplementos = nuevo registro + cierre (`ended_on`) del anterior, con `replaces_id`. Planes, documentos y plantillas = nueva versión, nunca sobrescribir lo entregado. |

Tipos usados en los diagramas: `uuid`, `text`, `numeric`, `int`, `bool`, `date`, `timestamptz`, `jsonb`. Las columnas `text[]` (etiquetas, alérgenos) se dibujan como `text` con el comentario "array".

---

## 2. Acceso y organización

```mermaid
erDiagram
    organizations ||--o{ organization_members : "tiene"
    profiles ||--o{ organization_members : "pertenece"
    organizations ||--o{ patients : "atiende"
    patients ||--o{ patient_assignments : "asignado a"
    profiles ||--o{ patient_assignments : "atiende"
    profiles ||--o{ patients : "responsable"

    organizations {
        uuid id PK
        text name
        text timezone
        text logo_storage_path
        jsonb report_header "metadatos"
        int default_appointment_minutes
        jsonb working_hours "metadatos"
        jsonb bioimpedance_devices "config equipos Omron"
        timestamptz created_at
        timestamptz archived_at
    }
    profiles {
        uuid id PK "igual a auth.users.id"
        text full_name
        text professional_title
        text license_number
        text isak_level
        timestamptz created_at
    }
    organization_members {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        text role "admin nutricionista administrativo"
        timestamptz created_at
        timestamptz archived_at
    }
    patients {
        uuid id PK
        uuid organization_id FK
        text first_name
        text last_name
        date birth_date
        text national_id "DNI opcional"
        text status
        uuid responsible_professional_id FK
        date admitted_on
        timestamptz created_at
        timestamptz archived_at
    }
    patient_assignments {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid user_id FK
        timestamptz assigned_at
        uuid assigned_by FK
        timestamptz archived_at "fin de asignacion"
    }
```

Notas:
- Los pacientes **no** son usuarios autenticados en esta versión (§16).
- `patients` contiene solo datos administrativos. El sexo y todo lo clínico vive en tablas clínicas, para que el rol administrativo pueda ver el listado sin acceder a datos clínicos.
- `responsible_professional_id` es informativo; el acceso lo da únicamente `patient_assignments` (un trigger crea la asignación del responsable al dar de alta).

---

## 3. Ficha clínica y anamnesis

```mermaid
erDiagram
    patients ||--o| clinical_histories : "tiene"
    patients ||--o{ patient_conditions : "registra"
    patients ||--o{ family_histories : "registra"
    patients ||--o{ medications : "toma"
    patients ||--o{ supplements : "toma"
    patients ||--o{ dietary_assessments : "evaluado en"
    medications ||--o| medications : "reemplaza"
    supplements ||--o| supplements : "reemplaza"
    consultations |o--o{ dietary_assessments : "relevada en"

    patients {
        uuid id PK
        uuid organization_id FK
    }
    consultations {
        uuid id PK
    }
    clinical_histories {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK "unique"
        text sex
        text consultation_reason
        text referral
        text expectations
        text patient_goal
        text family_work_context
        text nutritional_diagnosis
        text priorities
        text strategy
        text professional_objectives
        text observations
        timestamptz created_at
        timestamptz archived_at
    }
    patient_conditions {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        text condition_type "patologia cirugia internacion alergia intolerancia"
        text category
        text description
        date event_on
        bool is_active
        timestamptz archived_at
    }
    family_histories {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        text relationship
        text category
        text description
        timestamptz archived_at
    }
    medications {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        text name
        text dose
        text frequency
        text indication
        date started_on
        date ended_on
        uuid replaces_id FK
        timestamptz archived_at
    }
    supplements {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        text name
        text dose
        text frequency
        text indication
        date started_on
        date ended_on
        uuid replaces_id FK
        timestamptz archived_at
    }
    dietary_assessments {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid consultation_id FK
        date assessed_on
        int meals_per_day
        text meal_schedule
        text hydration
        text recall_24h
        text sport
        text sleep
        text smoking
        text free_text
        timestamptz archived_at
    }
```

---

## 4. Consultas, mediciones, Omron y objetivos

```mermaid
erDiagram
    patients ||--o{ consultations : "tiene"
    profiles ||--o{ consultations : "atiende"
    appointments |o--o| consultations : "origina"
    consultations ||--o| body_measurements : "registra"
    consultations ||--o| bioimpedance_assessments : "registra"
    patients ||--o{ body_measurements : "tiene"
    patients ||--o{ bioimpedance_assessments : "tiene"
    patients ||--o{ clinical_goals : "tiene"
    consultations |o--o{ clinical_goals : "definido en"

    patients {
        uuid id PK
    }
    profiles {
        uuid id PK
    }
    appointments {
        uuid id PK
    }
    consultations {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid professional_id FK
        uuid appointment_id FK
        timestamptz consultation_at "fecha clinica"
        text consultation_type
        text reason
        text clinical_evolution
        text indications
        date next_control_on
        numeric energy_kcal_day "requerimiento INGRESO"
        numeric protein_g_day
        numeric reference_weight_kg
        numeric protein_g_per_kg "SISTEMA"
        numeric protein_pct_energy "SISTEMA"
        numeric age_years_at_consultation "SISTEMA"
        text status "borrador finalizada"
        timestamptz finalized_at
        uuid finalized_by FK
        jsonb calc_snapshot "metadatos"
        timestamptz archived_at
    }
    body_measurements {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid consultation_id FK "unique"
        date measured_on "fecha clinica"
        numeric weight_kg
        numeric height_cm
        numeric waist_cm
        numeric hip_cm
        int systolic_mmhg
        int diastolic_mmhg
        int heart_rate_bpm
        numeric bmi "SISTEMA"
        numeric waist_hip_ratio "SISTEMA"
        jsonb calc_snapshot "metadatos"
        timestamptz archived_at
    }
    bioimpedance_assessments {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid consultation_id FK "unique"
        date measured_on "fecha clinica"
        text device_model
        numeric weight_kg
        numeric body_fat_pct
        numeric skeletal_muscle_pct
        numeric visceral_fat_level "sin unidad"
        text measurement_conditions
        numeric fat_mass_kg "SISTEMA"
        numeric fat_free_mass_kg "SISTEMA"
        numeric muscle_mass_kg "SISTEMA bloqueado"
        jsonb calc_snapshot "metadatos"
        timestamptz archived_at
    }
    clinical_goals {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid consultation_id FK
        text indicator
        text goal_kind "cuantitativo cualitativo"
        text unit
        numeric target_value
        numeric target_min
        numeric target_max
        text qualitative_target
        date defined_on "fecha clinica"
        date target_on
        text priority
        text status
        timestamptz archived_at
    }
```

Notas:
- Una consulta tiene **0 o 1** registro de mediciones y **0 o 1** de Omron (`unique (consultation_id)`). También se permiten mediciones sin consulta (`consultation_id` null) para no forzar una consulta vacía.
- Evolución y Carnet **no tienen tabla propia**: son vistas SQL (`v_patient_evolution`) sobre `consultations` + `body_measurements` + `bioimpedance_assessments`. Así la primera consulta aparece sin duplicar registros (§05, §07).
- Los valores SISTEMA de objetivos (valor inicial, último valor compatible, distancia al objetivo) se calculan en una vista (`v_goal_progress`), no se guardan.

---

## 5. Antropometría ISAK y registro de métodos

```mermaid
erDiagram
    patients ||--o{ anthropometry_assessments : "evaluado en"
    consultations |o--o{ anthropometry_assessments : "realizada en"
    anthropometry_assessments ||--o{ anthropometry_measurements : "contiene"
    anthropometry_assessments ||--o{ anthropometry_results : "produce"
    calculation_methods |o--o{ anthropometry_results : "calcula"
    organizations ||--o{ calculation_methods : "aprueba"
    profiles |o--o{ calculation_methods : "aprobador"

    patients {
        uuid id PK
    }
    consultations {
        uuid id PK
    }
    organizations {
        uuid id PK
    }
    profiles {
        uuid id PK
    }
    anthropometry_assessments {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid consultation_id FK
        date assessed_on "fecha clinica"
        int evaluation_number
        text subject_number
        text measurer_name
        text recorder_name
        text sport
        text position
        text activity_level "A a E"
        text menstruation
        text equipment
        text calibration
        numeric age_years_at_assessment "SISTEMA"
        numeric bmi "SISTEMA"
        numeric waist_hip_ratio "SISTEMA"
        numeric sum_6_skinfolds_mm "SISTEMA"
        numeric sum_8_skinfolds_mm "SISTEMA"
        text status "borrador finalizada"
        timestamptz finalized_at
        uuid finalized_by FK
        jsonb calc_snapshot "metadatos"
        timestamptz archived_at
    }
    anthropometry_measurements {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid assessment_id FK
        text site
        text measurement_kind "basica pliegue perimetro diametro"
        text unit "kg cm mm"
        numeric value_1
        numeric value_2
        numeric value_3
        numeric final_value
        text selection_procedure
        timestamptz archived_at
    }
    anthropometry_results {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid assessment_id FK
        text result_type
        numeric value
        text unit
        text origin "interno externo"
        uuid calculation_method_id FK
        text method_version
        text source
        jsonb inputs_snapshot "metadatos"
        timestamptz archived_at
    }
    calculation_methods {
        uuid id PK
        uuid organization_id FK
        text code
        text name
        text author
        text publication
        int year
        text version
        jsonb variables "metadatos"
        jsonb units "metadatos"
        jsonb coefficients "metadatos"
        text restrictions
        text population
        text precision_notes
        text status "pendiente validacion aprobado obsoleto"
        date approved_on
        uuid approved_by FK
        timestamptz archived_at
    }
```

Notas:
- Valores originales (`anthropometry_measurements`) separados de derivados (columnas SISTEMA de la evaluación y `anthropometry_results`).
- `anthropometry_assessments.status`: `borrador → finalizada` solo vía RPC `finalizar_antropometria`. Finalizada = evaluación, mediciones y resultados en solo lectura salvo `corregir_registro` (ver `permisos.md` §3.1).
- `anthropometry_results.origin = 'interno'` exige un `calculation_method_id` en estado `aprobado` (validado en trigger/RPC). `externo` permite cargar resultados de otra fuente con método, versión y fuente en texto (§09).
- Masa grasa y masa adiposa son `result_type` distintos y nunca se suman ni se grafican en la misma serie.
- ⚠️ Pendiente profesional (#3): set exacto de sitios de la proforma ISAK y tolerancias. Hasta entonces `selection_procedure` solo admite `manual`.

---

## 6. Laboratorio

```mermaid
erDiagram
    patients ||--o{ laboratory_studies : "tiene"
    consultations |o--o{ laboratory_studies : "revisado en"
    laboratory_studies ||--o{ laboratory_results : "contiene"
    laboratory_analytes ||--o{ laboratory_results : "mide"
    organizations ||--o{ laboratory_analytes : "catalogo"
    calculation_methods |o--o{ laboratory_results : "deriva"
    calculation_methods |o--o{ laboratory_analytes : "define derivado"
    laboratory_studies ||--o{ documents : "adjunta"

    patients {
        uuid id PK
    }
    consultations {
        uuid id PK
    }
    organizations {
        uuid id PK
    }
    calculation_methods {
        uuid id PK
    }
    documents {
        uuid id PK
    }
    laboratory_studies {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid consultation_id FK
        date extracted_on "fecha clinica"
        date reported_on
        text laboratory_name
        text study_type
        text requesting_professional
        text observations
        timestamptz archived_at
    }
    laboratory_analytes {
        uuid id PK
        uuid organization_id FK
        text code
        text name
        text category
        text result_kind "numerico cualitativo"
        text default_unit
        bool is_custom
        bool is_derived
        uuid calculation_method_id FK
        timestamptz archived_at
    }
    laboratory_results {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid study_id FK
        uuid analyte_id FK
        text comparator "menor mayor o vacio"
        numeric numeric_value
        text qualitative_value
        text unit
        numeric reference_low
        numeric reference_high
        text reference_text
        text analytical_method
        text origin "informado calculado"
        uuid calculation_method_id FK
        timestamptz archived_at
    }
```

---

## 7. Planes alimentarios y documentos

```mermaid
erDiagram
    patients ||--o{ nutrition_plans : "recibe"
    consultations |o--o{ nutrition_plans : "origina"
    nutrition_plans ||--|{ nutrition_plan_versions : "versiona"
    nutrition_plan_versions |o--o| nutrition_plan_versions : "reemplazada por"
    meal_templates |o--o{ nutrition_plan_versions : "base"
    weekly_menus |o--o{ nutrition_plan_versions : "menu complementario"
    documents |o--o{ nutrition_plan_versions : "PDF"
    patients ||--o{ documents : "tiene"
    consultations |o--o{ documents : "adjunta"
    documents |o--o| documents : "version anterior"

    patients {
        uuid id PK
    }
    consultations {
        uuid id PK
    }
    meal_templates {
        uuid id PK
    }
    weekly_menus {
        uuid id PK
    }
    nutrition_plans {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid consultation_id FK
        text title
        timestamptz archived_at
    }
    nutrition_plan_versions {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid plan_id FK
        int version_number
        text status
        date plan_date "fecha clinica"
        text objective
        numeric energy_kcal_day
        text exchanges_distribution
        uuid exchanges_document_id FK
        text indications
        text food_guide
        uuid weekly_menu_id FK
        uuid meal_template_id FK
        uuid external_pdf_document_id FK
        uuid delivered_document_id FK
        timestamptz approved_at
        uuid approved_by FK
        timestamptz delivered_at
        uuid delivered_by FK
        uuid replaced_by_version_id FK
        timestamptz archived_at
    }
    documents {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid consultation_id FK
        uuid laboratory_study_id FK
        text document_type
        text title
        date document_date "fecha clinica"
        text storage_bucket
        text storage_path "unique"
        int size_bytes
        text mime_type
        text checksum_sha256
        int version_number
        uuid previous_version_id FK
        timestamptz delivered_at
        jsonb snapshot "metadatos inmutable"
        timestamptz archived_at
    }
```

Notas:
- Estados de `nutrition_plan_versions.status`: `borrador → pendiente_revision → aprobado → entregado → reemplazado | archivado` (§13).
- Una versión `entregado` y su documento son inmutables: corregir = nueva versión (`version_number + 1`) que marca la anterior como `reemplazado`.
- `documents` es solo para archivos **de paciente** (bucket `patient-files`). Los archivos de recursos del consultorio (biblioteca, planes base, fotos de recetas, logo) se referencian con `storage_path` en su propia tabla (bucket `org-resources`).
- Carnet, informe antropométrico, evolución, comparativa de estudios y menú impresos se guardan como `documents` con `document_type` y `snapshot` inmutable de los datos usados (§15 Informes).

---

## 8. Agenda y recursos reutilizables

```mermaid
erDiagram
    patients ||--o{ appointments : "agenda"
    profiles ||--o{ appointments : "atiende"
    organizations ||--o{ meal_templates : "tiene"
    meal_templates |o--o{ meal_templates : "version de"
    organizations ||--o{ weekly_menus : "tiene"
    weekly_menus ||--o{ weekly_menu_items : "contiene"
    organizations ||--o{ recipes : "tiene"
    recipes ||--o{ recipe_ingredients : "contiene"
    organizations ||--o{ library_resources : "tiene"

    patients {
        uuid id PK
    }
    profiles {
        uuid id PK
    }
    organizations {
        uuid id PK
    }
    appointments {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK
        uuid professional_id FK
        timestamptz starts_at
        timestamptz ends_at
        text appointment_type "primera control antropometria combinada otro"
        text status
        text notes
        timestamptz archived_at
    }
    meal_templates {
        uuid id PK
        uuid organization_id FK
        uuid parent_template_id FK
        int version_number
        text name
        text objective
        numeric energy_kcal_day
        text category
        text preferences
        text restrictions
        text tags "array"
        text storage_path
        timestamptz archived_at
    }
    weekly_menus {
        uuid id PK
        uuid organization_id FK
        text name
        text category
        bool hide_quantities
        text notes
        text tags "array"
        timestamptz archived_at
    }
    weekly_menu_items {
        uuid id PK
        uuid organization_id FK
        uuid weekly_menu_id FK
        int day_of_week "1 lunes a 7 domingo"
        text meal_type
        text preparation
        text ingredients
        text notes
    }
    recipes {
        uuid id PK
        uuid organization_id FK
        text name
        text recipe_scope "clinico comercial"
        numeric yield_quantity
        text yield_unit
        numeric servings
        text procedure
        text storage_instructions
        text allergens "array"
        text restrictions "array"
        text photo_paths "array"
        bool nutrition_validated
        timestamptz archived_at
    }
    recipe_ingredients {
        uuid id PK
        uuid organization_id FK
        uuid recipe_id FK
        int position
        text ingredient_name
        numeric quantity
        text unit
        text notes
    }
    library_resources {
        uuid id PK
        uuid organization_id FK
        text title
        text author
        int year
        text category
        text tags "array"
        text description
        text reference
        text storage_path
        text license_notes
        timestamptz archived_at
    }
```

Notas:
- `weekly_menu_items`, `recipe_ingredients` y otras tablas hijas no tienen `archived_at` propio: se editan junto con el padre y se archivan con él.
- `appointments` tiene una restricción de exclusión (`btree_gist`) que impide dos turnos activos superpuestos del mismo profesional (§15).
- Los recursos del consultorio no llevan `patient_id`: un documento de paciente no pasa a recurso general sin anonimizar (§14).

---

## 9. Auditoría

```mermaid
erDiagram
    organizations ||--o{ audit_logs : "registra"
    profiles |o--o{ audit_logs : "actor"
    patients |o--o{ audit_logs : "afectado"

    organizations {
        uuid id PK
    }
    profiles {
        uuid id PK
    }
    patients {
        uuid id PK
    }
    audit_logs {
        uuid id PK
        uuid organization_id FK
        uuid patient_id FK "null si no aplica"
        uuid actor_id FK
        timestamptz occurred_at
        text action
        text table_name
        uuid record_id
        text changed_columns "array"
        jsonb old_values "metadatos"
        jsonb new_values "metadatos"
        text reason
    }
```

`audit_logs` es **append-only**: sin `updated_*` ni `archived_at`; triggers bloquean `UPDATE`, `DELETE` y `TRUNCATE` (ver `permisos.md` §6). `patient_id` y `actor_id` no tienen `ON DELETE CASCADE` (ninguna fila de negocio se borra).

---

## 10. Cardinalidades clave (resumen)

| Relación | Cardinalidad | Restricción |
|---|---|---|
| organizations → organization_members | 1 : N | `unique (organization_id, user_id)` |
| patients → patient_assignments | 1 : N | `unique (patient_id, user_id) where archived_at is null` |
| patients → clinical_histories | 1 : 0..1 | `unique (patient_id)` |
| patients → consultations | 1 : N | |
| consultations → body_measurements | 1 : 0..1 | `unique (consultation_id)` |
| consultations → bioimpedance_assessments | 1 : 0..1 | `unique (consultation_id)` |
| appointments → consultations | 0..1 : 0..1 | `unique (appointment_id)` en `consultations` |
| anthropometry_assessments → anthropometry_measurements | 1 : N | `unique (assessment_id, site)` |
| laboratory_studies → laboratory_results | 1 : N | `unique (study_id, analyte_id)` |
| nutrition_plans → nutrition_plan_versions | 1 : 1..N | `unique (plan_id, version_number)`; máx. 1 versión `entregado` vigente por plan (índice único parcial) |
| calculation_methods | — | `unique (organization_id, code, version)`; una versión `aprobado` es inmutable |
| laboratory_analytes | — | `unique (organization_id, code)` |
| documents | — | `unique (storage_bucket, storage_path)` |

Regla de borrado de FKs: **`on delete restrict`** en todas las relaciones, incluidas `profiles.id → auth.users` y `organization_members.user_id → profiles` (no hay borrado físico). Dar de baja a un usuario = archivar su membresía y deshabilitarlo en Auth, sin borrarlo.

---

## 11. Índices previstos

Además de las PK y los `unique` de la tabla anterior:

| Tabla | Índice | Uso |
|---|---|---|
| organization_members | `(user_id) where archived_at is null` | helpers RLS (`is_org_member`, `has_org_role`) |
| patient_assignments | `(user_id, patient_id) where archived_at is null` | helper `can_access_patient` |
| patients | `(organization_id, status) where archived_at is null` | listado activo |
| patients | `(organization_id, last_name, first_name)` | búsqueda y detección de duplicados |
| patients | `(organization_id, national_id) where national_id is not null` | búsqueda por DNI / duplicados (no unique: §03 pide avisar, no bloquear) |
| patients | `(organization_id, birth_date)` | duplicados nombre + fecha de nacimiento |
| consultations | `(patient_id, consultation_at desc)` | historial, evolución, primera/última consulta |
| consultations | `(organization_id, consultation_at)` | dashboard (consultas del período) |
| body_measurements | `(patient_id, measured_on)` | evolución, carnet |
| bioimpedance_assessments | `(patient_id, measured_on)` | evolución, carnet |
| clinical_goals | `(patient_id, status)` | objetivos activos |
| medications / supplements | `(patient_id, ended_on)` | medicación vigente |
| patient_conditions / family_histories | `(patient_id)` | ficha |
| dietary_assessments | `(patient_id, assessed_on desc)` | ficha |
| anthropometry_assessments | `(patient_id, assessed_on)` | comparativa |
| anthropometry_measurements | `(assessment_id)` | carga de evaluación |
| anthropometry_results | `(assessment_id)`, `(patient_id, result_type)` | comparativa, gráficos por método |
| laboratory_studies | `(patient_id, extracted_on)` | vista Estudios |
| laboratory_results | `(patient_id, analyte_id)` | tabla por analito × fecha |
| nutrition_plan_versions | `(patient_id, status)`, `(organization_id, status)` | historial de planes, dashboard "planes pendientes" |
| documents | `(patient_id, document_type, document_date)` | listado y filtros |
| appointments | `gist (professional_id, tstzrange(starts_at, ends_at)) where status not in ('cancelado') and archived_at is null` | exclusión de superposición |
| appointments | `(organization_id, starts_at)`, `(patient_id, starts_at)` | agenda, próximo turno |
| meal_templates / weekly_menus / recipes / library_resources | `(organization_id, category)` + `gin (tags)` | búsqueda y filtros |
| calculation_methods | `(organization_id, status)` | métodos ejecutables |
| audit_logs | `(organization_id, occurred_at desc)`, `(patient_id, occurred_at desc)`, `(table_name, record_id)` | vista de auditoría, exportación |

Toda FK tiene su índice (regla de Supabase: FKs sin índice degradan RLS y joins). Los índices de búsqueda por texto (trigram) quedan para cuando haya volumen real.

---

## 12. Relación con el modelo actual

La migración existente `supabase/migrations/20260915005329_create_consultorio_schema.sql` define `patients` (PK `text`), `consultations`, `evolution_rows` y `events` con datos en JSONB (`ficha`, `data`) y políticas abiertas a `anon`. Este ERD **no reutiliza** esas tablas:
- `patients` y `consultations` tienen el **mismo nombre** que las nuevas. La migración de T1.3 debe renombrarlas (propuesta: `legacy_patients`, `legacy_consultations`, `legacy_evolution_rows`, `legacy_events`) y cerrarles el acceso antes de crear las nuevas. Se exportan en T9.1 y se eliminan en T9.4.
- `evolution_rows` desaparece: Evolución es una vista sobre consultas y mediciones.
- `events` se reemplaza por `appointments`.
- El mapeo campo a campo lo define `docs/inventario-prototipo.md` (T0.1).
