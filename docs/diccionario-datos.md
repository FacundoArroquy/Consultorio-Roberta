# Diccionario de datos — Consultorio NutriFree (T0.2)

Complementa a [`erd.md`](erd.md) (convenciones, relaciones e índices) y [`permisos.md`](permisos.md).
Estado: **propuesta para validar**. Los nombres de tablas y columnas son los que usarán las migraciones de las Fases 1 a 8.

## Leyenda

- **INGRESO**: lo escribe o selecciona la profesional (o el usuario autorizado).
- **SISTEMA**: lo completa Postgres (default, trigger, columna derivada) o una RPC. El cliente nunca lo envía; si lo envía, el trigger lo sobrescribe.
- **Obligatorio**: `sí` = `not null`. `cond.` = obligatorio según otra columna (se valida con `check`).
- **Unidad**: unidad física en la que se guarda el valor. `—` = no aplica.
- ⚠️ **Pendiente profesional (#N)**: depende del punto N de [`plan/pendientes-profesional.md`](plan/pendientes-profesional.md). Se crea la columna (nullable) pero no se habilita su uso o cálculo hasta resolverlo.

## Columnas comunes

Para no repetirlas, cada tabla indica cuáles incluye.

**(C) Columnas de auditoría de fila** — todas las tablas de negocio salvo `audit_logs`:

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| id | uuid | — | sí | SISTEMA | `default gen_random_uuid()` |
| created_at | timestamptz | — | sí | SISTEMA | fecha de **carga**, `default now()` |
| created_by | uuid | — | sí | SISTEMA | FK `profiles.id`; `auth.uid()` por trigger |
| updated_at | timestamptz | — | no | SISTEMA | trigger `set_audit_columns` |
| updated_by | uuid | — | no | SISTEMA | FK `profiles.id` |
| archived_at | timestamptz | — | no | SISTEMA | archivado lógico; `null` = activo. Se setea por acción "Archivar" |

**(O)** `organization_id uuid not null` FK `organizations.id` — SISTEMA (se toma del contexto de la organización activa; la RLS verifica pertenencia). Inmutable después del alta.

**(P)** `patient_id uuid not null` FK compuesta `(organization_id, patient_id) → patients (organization_id, id)` — SISTEMA (contexto del paciente abierto). Inmutable después del alta.

**(S)** `calc_snapshot jsonb` — SISTEMA. Metadatos de los derivados: por cada columna derivada, `{ "method": "<calculation_methods.code>", "version": "<version>", "computed_at": "<timestamptz>" }`. No contiene valores clínicos de entrada.

---

## 1. Acceso y organización

### organizations — (C)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| name | text | — | sí | INGRESO | nombre del consultorio |
| timezone | text | — | sí | INGRESO | default `America/Argentina/Buenos_Aires` |
| logo_storage_path | text | — | no | INGRESO | ruta en bucket `org-resources`; logo original únicamente. ⚠️ Pendiente profesional (#7) |
| report_header | jsonb | — | no | INGRESO | metadatos del encabezado de informes (nombre profesional, matrícula, ISAK, red social). Configurable (§09, §15) |
| default_appointment_minutes | int | min | no | INGRESO | duración por defecto de turnos; `check (> 0)` |
| working_hours | jsonb | — | no | INGRESO | metadatos de horarios de atención |
| unit_preferences | jsonb | — | no | INGRESO | preferencias de visualización (no cambia la unidad guardada) |
| bioimpedance_devices | jsonb | — | no | INGRESO | configuración de equipos Omron de la organización: lista de `{ "model": text, "muscle_pct_compatible": bool }`. Solo `admin` la edita. `bioimpedance_assessments.device_model` debe estar en la lista (trigger). `muscle_pct_compatible = true` habilita `omron_masa_muscular_kg` para ese modelo (además de que el método esté `aprobado`). Mientras no se confirme el modelo, ninguno es compatible. ⚠️ Pendiente profesional (#4) |

### profiles — (C sin `organization_id`)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| id | uuid | — | sí | SISTEMA | PK y FK `auth.users.id` (`on delete restrict`) |
| full_name | text | — | sí | INGRESO | |
| professional_title | text | — | no | INGRESO | ej. "Lic. en Nutrición" |
| license_number | text | — | no | INGRESO | matrícula profesional |
| isak_level | text | — | no | INGRESO | nivel de acreditación ISAK |
| signature_storage_path | text | — | no | INGRESO | firma para informes, bucket `org-resources` |

No guarda email ni contraseña: viven en `auth.users`.

### organization_members — (C)(O)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| user_id | uuid | — | sí | INGRESO | FK `profiles.id`; `unique (organization_id, user_id)` |
| role | text | — | sí | INGRESO | `check in ('admin','nutricionista','administrativo')`. `admin` = propietario/admin |

### patients — (C)(O)

Solo datos administrativos (§03). Nada clínico.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| first_name | text | — | sí | INGRESO | |
| last_name | text | — | sí | INGRESO | |
| birth_date | date | — | sí | INGRESO | base de la edad calculada |
| national_id | text | — | no | INGRESO | DNI opcional; **no** es clave ni `unique` (se avisa de duplicados sin bloquear) |
| phone | text | — | no | INGRESO | opcional; el PDF lo pide en el alta: obligatorio u opcional **a validar** con la profesional |
| email | text | — | no | INGRESO | |
| city | text | — | no | INGRESO | localidad |
| address | text | — | no | INGRESO | domicilio opcional |
| occupation | text | — | no | INGRESO | |
| health_insurance | text | — | no | INGRESO | obra social opcional |
| emergency_contact | text | — | no | INGRESO | contacto de emergencia opcional |
| responsible_professional_id | uuid | — | sí | INGRESO | FK `profiles.id`; debe ser miembro `admin` o `nutricionista` de la organización (trigger). Al dar de alta se crea su `patient_assignments` |
| status | text | — | sí | INGRESO | `check in ('activo','seguimiento','alta','inactivo','archivado')`, default `activo` |
| admitted_on | date | — | sí | SISTEMA | fecha de alta, `default current_date` |

Edad: SISTEMA, **no se guarda**; se calcula en vistas a partir de `birth_date` y la fecha de referencia. `unique (organization_id, id)` para las FKs compuestas.

### patient_assignments — (C)(O)(P)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| user_id | uuid | — | sí | INGRESO | FK `profiles.id`; miembro activo con rol `admin` o `nutricionista` de la misma organización (trigger) |
| assigned_at | timestamptz | — | sí | SISTEMA | `default now()` |
| assigned_by | uuid | — | sí | SISTEMA | `auth.uid()` |

`archived_at` = fin de la asignación. `unique (patient_id, user_id) where archived_at is null`.

---

## 2. Ficha clínica y anamnesis

### clinical_histories — (C)(O)(P)

Una por paciente (`unique (patient_id)`). Identificación clínica, motivo y criterio profesional (§04).

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| sex | text | — | no | INGRESO | solo cuando sea clínicamente pertinente. Valores a definir con la profesional |
| consultation_reason | text | — | no | INGRESO | motivo de consulta |
| referral | text | — | no | INGRESO | derivación |
| expectations | text | — | no | INGRESO | |
| patient_goal | text | — | no | INGRESO | objetivo expresado por el paciente |
| family_work_context | text | — | no | INGRESO | contexto familiar/laboral |
| nutritional_diagnosis | text | — | no | INGRESO | criterio profesional; nunca inferido por el sistema |
| priorities | text | — | no | INGRESO | |
| strategy | text | — | no | INGRESO | |
| professional_objectives | text | — | no | INGRESO | objetivos en texto; los medibles van en `clinical_goals` |
| observations | text | — | no | INGRESO | |

### patient_conditions — (C)(O)(P)

Antecedentes personales estructurados + texto libre (§04).

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| condition_type | text | — | sí | INGRESO | `check in ('patologia','cirugia','internacion','alergia','intolerancia')` |
| category | text | — | cond. | INGRESO | obligatorio si `patologia`: `check in ('cardiovascular','diabetes','dislipidemia','hipertension','tiroidea','celiaquia','digestiva','hepatica','renal','autoinmune','otra')` |
| description | text | — | sí | INGRESO | detalle (texto libre) |
| event_on | date | — | no | INGRESO | fecha de diagnóstico, cirugía o internación (puede ser aproximada) |
| is_active | bool | — | no | INGRESO | vigente / resuelto |
| observations | text | — | no | INGRESO | |

### family_histories — (C)(O)(P)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| relationship | text | — | no | INGRESO | parentesco |
| category | text | — | no | INGRESO | mismo catálogo que `patient_conditions.category` |
| description | text | — | sí | INGRESO | antecedente familiar/genético |
| observations | text | — | no | INGRESO | |

### medications — (C)(O)(P)

Cambios = nuevo registro + cierre del anterior, nunca sobrescribir (§04).

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| name | text | — | sí | INGRESO | |
| dose | text | — | no | INGRESO | texto (dosis y unidad tal como la indica la receta) |
| frequency | text | — | no | INGRESO | |
| indication | text | — | no | INGRESO | |
| started_on | date | — | no | INGRESO | |
| ended_on | date | — | no | INGRESO | `check (ended_on >= started_on)` |
| replaces_id | uuid | — | no | SISTEMA | FK `medications.id` del registro que reemplaza (misma `patient_id`) |
| observations | text | — | no | INGRESO | |

### supplements — (C)(O)(P)

Misma estructura que `medications` (`replaces_id` → `supplements.id`).

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| name | text | — | sí | INGRESO | |
| dose | text | — | no | INGRESO | |
| frequency | text | — | no | INGRESO | |
| indication | text | — | no | INGRESO | |
| started_on | date | — | no | INGRESO | |
| ended_on | date | — | no | INGRESO | |
| replaces_id | uuid | — | no | SISTEMA | FK `supplements.id` |
| observations | text | — | no | INGRESO | |

### dietary_assessments — (C)(O)(P)

Anamnesis alimentaria + actividad y hábitos (§04). Varias por paciente a lo largo del tiempo. Campos en texto porque la especificación no define escalas; no se inventan categorías.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| consultation_id | uuid | — | no | INGRESO | FK compuesta `(patient_id, consultation_id) → consultations` |
| assessed_on | date | — | sí | INGRESO | fecha clínica; default fecha de la consulta |
| meals_per_day | int | comidas/día | no | INGRESO | `check (between 0 and 12)` |
| meal_schedule | text | — | no | INGRESO | horarios |
| breakfast | text | — | no | INGRESO | desayuno |
| lunch | text | — | no | INGRESO | almuerzo |
| afternoon_snack | text | — | no | INGRESO | merienda |
| dinner | text | — | no | INGRESO | cena |
| snacks | text | — | no | INGRESO | colaciones |
| fruits | text | — | no | INGRESO | |
| vegetables | text | — | no | INGRESO | |
| meats | text | — | no | INGRESO | |
| dairy | text | — | no | INGRESO | lácteos |
| cereals | text | — | no | INGRESO | |
| legumes | text | — | no | INGRESO | |
| beverages | text | — | no | INGRESO | bebidas |
| hydration | text | — | no | INGRESO | |
| alcohol | text | — | no | INGRESO | |
| preferences | text | — | no | INGRESO | |
| dislikes | text | — | no | INGRESO | rechazos |
| restrictions | text | — | no | INGRESO | |
| eating_out | text | — | no | INGRESO | comidas fuera del hogar |
| food_organization | text | — | no | INGRESO | organización (compras, cocina) |
| barriers | text | — | no | INGRESO | |
| recall_24h | text | — | no | INGRESO | registro de 24 h opcional |
| sport | text | — | no | INGRESO | |
| sport_position | text | — | no | INGRESO | |
| activity_frequency | text | — | no | INGRESO | |
| activity_duration | text | — | no | INGRESO | |
| activity_intensity | text | — | no | INGRESO | |
| activity_schedule | text | — | no | INGRESO | horarios de entrenamiento |
| competitions | text | — | no | INGRESO | |
| sleep | text | — | no | INGRESO | |
| rest | text | — | no | INGRESO | descanso |
| stress | text | — | no | INGRESO | |
| smoking | text | — | no | INGRESO | cuando corresponda |
| free_text | text | — | no | INGRESO | campo amplio |

---

## 3. Consultas, mediciones, Omron y objetivos

### consultations — (C)(O)(P)(S)

Incluye requerimientos (§05): son 1:1 con la consulta y vienen del Excel Garavaglia externo. `unique (patient_id, id)` para FKs compuestas de hijos.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| professional_id | uuid | — | sí | INGRESO | FK `profiles.id`; default `auth.uid()` |
| appointment_id | uuid | — | no | INGRESO | FK `appointments.id`, `unique` |
| consultation_at | timestamptz | — | sí | INGRESO | fecha y hora clínica |
| consultation_type | text | — | sí | INGRESO | `check in ('primera','control','antropometria','combinada','otro')` (fuente del catálogo; `pantallas.md` y `appointments.appointment_type` usan los mismos) |
| reason | text | — | no | INGRESO | motivo |
| clinical_evolution | text | — | no | INGRESO | |
| symptoms | text | — | no | INGRESO | |
| adherence | text | — | no | INGRESO | |
| difficulties | text | — | no | INGRESO | |
| changes | text | — | no | INGRESO | cambios de hábitos/medicación/actividad |
| indications | text | — | no | INGRESO | |
| next_control_on | date | — | no | INGRESO | próximo control |
| observations | text | — | no | INGRESO | |
| energy_kcal_day | numeric | kcal/día | no | INGRESO | VCT; `check (> 0)` |
| protein_g_day | numeric | g/día | no | INGRESO | `check (>= 0)` |
| carbs_g_day | numeric | g/día | no | INGRESO | hidratos disponibles |
| fat_g_day | numeric | g/día | no | INGRESO | |
| fiber_g_day | numeric | g/día | no | INGRESO | |
| hydration | text | — | no | INGRESO | indicación de hidratación en texto libre (unidad a confirmar con la profesional; si se define, pasa a columna numérica por migración) |
| requirements_notes | text | — | no | INGRESO | objetivos de los requerimientos; discrepancias |
| reference_weight_kg | numeric | kg | no | INGRESO | `check (> 0)`. Peso de referencia **explícito** para g/kg (§10); sugerido desde la medición, editable |
| protein_g_per_kg | numeric | g/kg/día | no | SISTEMA | `protein_g_day / reference_weight_kg`; `null` si falta o peso ≤ 0 |
| carbs_g_per_kg | numeric | g/kg/día | no | SISTEMA | idem |
| fat_g_per_kg | numeric | g/kg/día | no | SISTEMA | idem |
| protein_pct_energy | numeric | % | no | SISTEMA | `protein_g_day × 4 / energy_kcal_day × 100` |
| carbs_pct_energy | numeric | % | no | SISTEMA | `× 4` |
| fat_pct_energy | numeric | % | no | SISTEMA | `× 9` |
| age_years_at_consultation | numeric | años | no | SISTEMA | edad exacta a `consultation_at` (decimal, para pediatría futura) |
| status | text | — | sí | SISTEMA | `borrador` (default) o `finalizada`. Sin `UPDATE` directo para `authenticated` (privilegio por columna); el paso a `finalizada` solo vía RPC `security definer` `finalizar_consulta`, y el trigger `private.enforce_state_transition()` valida la transición (ver `permisos.md` §3.1). Finalizada = solo lectura salvo `corregir_registro` |
| finalized_at | timestamptz | — | cond. | SISTEMA | obligatorio si `finalizada` |
| finalized_by | uuid | — | cond. | SISTEMA | FK `profiles.id` |

### body_measurements — (C)(O)(P)(S)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| consultation_id | uuid | — | no | INGRESO | FK compuesta a `consultations`; `unique` |
| measured_on | date | — | sí | INGRESO | fecha clínica; default fecha de la consulta |
| weight_kg | numeric | kg | no | INGRESO | `check (> 0)`. No se copia de la consulta anterior |
| height_cm | numeric | cm | no | INGRESO | `check (> 0)`. La UI sugiere la anterior y es editable |
| waist_cm | numeric | cm | no | INGRESO | `check (> 0)`. No se copia de la anterior |
| hip_cm | numeric | cm | no | INGRESO | opcional, `check (> 0)` |
| systolic_mmhg | int | mmHg | no | INGRESO | opcional |
| diastolic_mmhg | int | mmHg | no | INGRESO | opcional |
| heart_rate_bpm | int | lpm | no | INGRESO | opcional |
| observations | text | — | no | INGRESO | |
| bmi | numeric | kg/m² | no | SISTEMA | `weight_kg / (height_cm/100)²`; `null` si falta dato. Sin clasificación adulta en menores |
| waist_hip_ratio | numeric | — | no | SISTEMA | `waist_cm / hip_cm`; `null` sin cadera |
| age_years_at_measurement | numeric | años | no | SISTEMA | |

Índice cintura/talla: **no se crea** columna hasta aprobación. ⚠️ Pendiente profesional (#6).

### bioimpedance_assessments — (C)(O)(P)(S)

Omron (§05). Derivados etiquetados como "estimación Omron".

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| consultation_id | uuid | — | no | INGRESO | FK compuesta; `unique` |
| measured_on | date | — | sí | INGRESO | fecha clínica |
| device_model | text | — | sí | INGRESO | modelo del equipo; debe existir en `organizations.bioimpedance_devices`. ⚠️ Pendiente profesional (#4) (modelo exacto) |
| weight_kg | numeric | kg | sí | INGRESO | peso asociado a la medición Omron |
| body_fat_pct | numeric | % | no | INGRESO | `check (between 0 and 100)` |
| skeletal_muscle_pct | numeric | % | no | INGRESO | `check (between 0 and 100)` |
| visceral_fat_level | numeric | nivel (sin unidad) | no | INGRESO | se guarda tal cual; **no** se convierte a kg ni % |
| measurement_conditions | text | — | no | INGRESO | ayuno, hidratación, horario, etc. |
| observations | text | — | no | INGRESO | |
| fat_mass_kg | numeric | kg | no | SISTEMA | `weight_kg × body_fat_pct / 100` |
| fat_free_mass_kg | numeric | kg | no | SISTEMA | `weight_kg − fat_mass_kg` |
| muscle_mass_kg | numeric | kg | no | SISTEMA | `weight_kg × skeletal_muscle_pct / 100` **solo** si el modelo tiene `muscle_pct_compatible = true` en `organizations.bioimpedance_devices` y el método `omron_masa_muscular_kg` está `aprobado`; queda `null` mientras tanto. ⚠️ Pendiente profesional (#4) |

### clinical_goals — (C)(O)(P)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| consultation_id | uuid | — | no | INGRESO | consulta donde se definió |
| indicator | text | — | sí | INGRESO | ej. peso, cintura, grasa Omron %, hidratación |
| goal_kind | text | — | sí | INGRESO | `check in ('cuantitativo','cualitativo')` |
| unit | text | — | cond. | INGRESO | obligatorio si `cuantitativo` |
| target_value | numeric | según `unit` | no | INGRESO | valor puntual |
| target_min | numeric | según `unit` | no | INGRESO | rango |
| target_max | numeric | según `unit` | no | INGRESO | `check (target_min <= target_max)` |
| qualitative_target | text | — | cond. | INGRESO | obligatorio si `cualitativo` (hábitos, hidratación, rendimiento) |
| defined_on | date | — | sí | INGRESO | fecha de definición |
| target_on | date | — | no | INGRESO | fecha objetivo opcional |
| priority | text | — | no | INGRESO | valores a definir con la profesional |
| context | text | — | no | INGRESO | |
| status | text | — | sí | INGRESO | lo confirma la profesional; nunca automático. Valores propuestos: `activo`, `cumplido`, `no_cumplido`, `reemplazado` (a validar) |
| observations | text | — | no | INGRESO | |

Valor inicial, último valor compatible y distancia al objetivo: SISTEMA en vista `v_goal_progress`, no se guardan.

---

## 4. Antropometría ISAK y métodos

### anthropometry_assessments — (C)(O)(P)(S)

Encabezado de la proforma (§08). `unique (patient_id, id)`.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| consultation_id | uuid | — | no | INGRESO | |
| assessed_on | date | — | sí | INGRESO | fecha clínica |
| evaluation_number | int | — | no | INGRESO | nº de evaluación |
| subject_number | text | — | no | INGRESO | sujeto nº |
| measurer_name | text | — | no | INGRESO | medidor |
| recorder_name | text | — | no | INGRESO | anotador |
| sport | text | — | no | INGRESO | |
| position | text | — | no | INGRESO | posición |
| activity_level | text | — | no | INGRESO | `check in ('A','B','C','D','E')` |
| menstruation | text | — | no | INGRESO | cuando corresponda |
| equipment | text | — | no | INGRESO | |
| calibration | text | — | no | INGRESO | opcional |
| technical_quality | text | — | no | INGRESO | calidad técnica |
| observations | text | — | no | INGRESO | |
| age_years_at_assessment | numeric | años | no | SISTEMA | |
| bmi | numeric | kg/m² | no | SISTEMA | desde `peso` y `talla` de `anthropometry_measurements` |
| waist_hip_ratio | numeric | — | no | SISTEMA | `cintura_minima / cadera_maxima` |
| sum_6_skinfolds_mm | numeric | mm | no | SISTEMA | Σ6 = tríceps + subescapular + supraespinal + abdominal + muslo anterior + pantorrilla medial; `null` si falta uno |
| sum_8_skinfolds_mm | numeric | mm | no | SISTEMA | Σ8 = Σ6 + bíceps + cresta ilíaca; `null` si falta uno |
| status | text | — | sí | SISTEMA | `borrador` (default) o `finalizada`. Sin `UPDATE` directo (privilegio por columna); el paso a `finalizada` solo vía RPC `finalizar_antropometria` + trigger `private.enforce_state_transition()` (`permisos.md` §3.1). Finalizada = la evaluación, sus mediciones y resultados quedan en solo lectura salvo `corregir_registro` |
| finalized_at | timestamptz | — | cond. | SISTEMA | obligatorio si `finalizada` |
| finalized_by | uuid | — | cond. | SISTEMA | FK `profiles.id` |

Los SISTEMA se recalculan por trigger cuando cambia cualquier fila de `anthropometry_measurements` de la evaluación.

### anthropometry_measurements — (C)(O)(P)

Valores originales, una fila por sitio. `unique (assessment_id, site)`.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| assessment_id | uuid | — | sí | SISTEMA | FK compuesta `(patient_id, assessment_id) → anthropometry_assessments` |
| measurement_kind | text | — | sí | SISTEMA | `basica`, `pliegue`, `perimetro`, `diametro`; se deriva de `site` |
| site | text | — | sí | INGRESO | ver catálogo abajo |
| unit | text | — | sí | SISTEMA | `kg` (peso), `cm` (talla, perímetros, diámetros), `mm` (pliegues); se deriva de `site` |
| value_1 | numeric | `unit` | no | INGRESO | primera medición, `check (> 0)` |
| value_2 | numeric | `unit` | no | INGRESO | segunda |
| value_3 | numeric | `unit` | no | INGRESO | tercera si corresponde |
| final_value | numeric | `unit` | no | INGRESO | valor final seleccionado |
| selection_procedure | text | — | no | INGRESO | `manual`. `media` / `mediana` y tolerancias automáticas solo tras validar protocolo. ⚠️ Pendiente profesional (#3) |

Catálogo de `site` (check):
- Básicas: `peso` (kg), `talla` (cm), `talla_sentada` (cm, si corresponde).
- Pliegues (mm): `pliegue_triceps`, `pliegue_subescapular`, `pliegue_biceps`, `pliegue_cresta_iliaca`, `pliegue_supraespinal`, `pliegue_abdominal`, `pliegue_muslo_anterior`, `pliegue_pantorrilla_medial`.
- Perímetros (cm): `perimetro_brazo_relajado`, `perimetro_brazo_flexionado_contraido`, `perimetro_cintura_minima`, `perimetro_cadera_maxima`, `perimetro_pantorrilla_maxima`, `perimetro_muslo_medio` (si corresponde al método).
- Diámetros (cm): `diametro_humero_biepicondilar`, `diametro_femur_biepicondilar`.
- ⚠️ Pendiente profesional (#3): otros sitios de la proforma vigente se agregan por migración al confirmarse. Error técnico de medición: ampliación futura validada, sin columna por ahora.

### anthropometry_results — (C)(O)(P)

Resultados de composición: internos (método aprobado) o externos (§09).

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| assessment_id | uuid | — | sí | SISTEMA | FK compuesta |
| result_type | text | — | sí | INGRESO | `masa_muscular_esqueletica`, `masa_adiposa`, `masa_grasa`, `masa_libre_grasa`, `masa_osea`, `masa_residual`, `masa_piel`, `perimetro_corregido` (+ sitio). Masa grasa ≠ masa adiposa |
| site | text | — | cond. | INGRESO | obligatorio para `perimetro_corregido` |
| value | numeric | `unit` | sí | INGRESO/SISTEMA | INGRESO si `externo`; SISTEMA si `interno` |
| unit | text | — | sí | INGRESO | `kg`, `%`, `cm` |
| origin | text | — | sí | INGRESO | `check in ('interno','externo')` |
| calculation_method_id | uuid | — | cond. | INGRESO | obligatorio si `interno` y el método debe estar `aprobado` (trigger). Opcional si `externo` |
| method_name | text | — | cond. | INGRESO | obligatorio si `externo` sin método registrado |
| method_version | text | — | sí | INGRESO/SISTEMA | copia de la versión del método al momento del cálculo |
| source | text | — | no | INGRESO | fuente del resultado externo |
| inputs_snapshot | jsonb | — | no | SISTEMA | entradas usadas por la fórmula (metadatos del cálculo, para reproducibilidad) |
| observations | text | — | no | INGRESO | |

Perímetro corregido = perímetro − π × pliegue/10, **solo** cuando un método validado lo requiere. Poortmans, masa adiposa 2, Lee, multicompartimental: bloqueados. ⚠️ Pendiente profesional (#1, #2, #8).

### calculation_methods — (C)(O)

Registro de métodos (§11). Las fórmulas básicas aprobadas (§10) se cargan como filas `aprobado` al crear la organización.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| code | text | — | sí | INGRESO | id del catálogo de `formulas.md`, ej. `imc`, `icc`, `sum6_pliegues`, `sum8_pliegues`, `omron_masa_grasa_kg`, `omron_masa_muscular_kg`, `poortmans_mme` |
| name | text | — | sí | INGRESO | |
| author | text | — | no | INGRESO | |
| publication | text | — | no | INGRESO | |
| year | int | — | no | INGRESO | |
| version | text | — | sí | INGRESO | `unique (organization_id, code, version)` |
| variables | jsonb | — | no | INGRESO | definición de variables (metadatos del método) |
| units | jsonb | — | no | INGRESO | unidades por variable |
| coefficients | jsonb | — | no | INGRESO | coeficientes publicados |
| restrictions | text | — | no | INGRESO | |
| population | text | — | no | INGRESO | |
| precision_notes | text | — | no | INGRESO | |
| status | text | — | sí | SISTEMA | `pendiente` (default), `validacion`, `aprobado`, `obsoleto`. Sin `UPDATE` directo (privilegio por columna): `→ aprobado` solo vía RPC `aprobar_metodo`; `pendiente ↔ validacion` y `→ obsoleto` vía `cambiar_estado_metodo`; el trigger `private.enforce_state_transition()` valida la transición (`permisos.md` §3.1) |
| approved_on | date | — | cond. | SISTEMA | |
| approved_by | uuid | — | cond. | SISTEMA | FK `profiles.id`; debe ser `admin` |

Una fila `aprobado` es inmutable; cambios = nueva `version`.

---

## 5. Laboratorio

### laboratory_studies — (C)(O)(P)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| consultation_id | uuid | — | no | INGRESO | |
| extracted_on | date | — | sí | INGRESO | fecha de extracción (fecha clínica) |
| reported_on | date | — | no | INGRESO | fecha del informe |
| laboratory_name | text | — | no | INGRESO | |
| study_type | text | — | no | INGRESO | |
| requesting_professional | text | — | no | INGRESO | puede ser externo, por eso texto |
| observations | text | — | no | INGRESO | |

El archivo original (PDF/imagen) va en `documents` con `laboratory_study_id`.

### laboratory_analytes — (C)(O)

Catálogo ampliable por organización (§12), sembrado al crear la organización.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| code | text | — | sí | INGRESO | `unique (organization_id, code)` |
| name | text | — | sí | INGRESO | |
| category | text | — | no | INGRESO | ej. glucídico, lipídico, hepático, renal, hemograma, hierro, tiroides, vitaminas y minerales, inflamación, celiaquía |
| result_kind | text | — | sí | INGRESO | `numerico` o `cualitativo` |
| default_unit | text | — | no | INGRESO | unidad sugerida; el resultado guarda la suya |
| is_custom | bool | — | sí | SISTEMA | `true` si lo creó un usuario |
| is_derived | bool | — | sí | SISTEMA | `true` para no HDL / HOMA-IR |
| calculation_method_id | uuid | — | cond. | SISTEMA | obligatorio si `is_derived` |

Catálogo inicial: glucemia, insulina, HbA1c, colesterol total, HDL, LDL, triglicéridos, AST/GOT, ALT/GPT, GGT, fosfatasa alcalina, bilirrubinas, albúmina, creatinina, urea, filtrado informado, ácido úrico, sodio, potasio, hemoglobina, hematocrito, eritrocitos, leucocitos, plaquetas, VCM, HCM, CHCM, hierro, ferritina, transferrina, saturación, capacidad de fijación, TSH, T4 libre, T3 libre, anticuerpos tiroideos, vitamina D, B12, folato, calcio, magnesio, fósforo, zinc, PCR, eritrosedimentación, antitransglutaminasa IgA/IgG, antiendomisio IgA/IgG, IgA total, péptidos de gliadina deamidada. HOMA-IR y no HDL como derivados bloqueados. ⚠️ Pendiente profesional (#6).

### laboratory_results — (C)(O)(P)

`unique (study_id, analyte_id)`.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| study_id | uuid | — | sí | SISTEMA | FK compuesta `(patient_id, study_id) → laboratory_studies` |
| analyte_id | uuid | — | sí | INGRESO | FK `laboratory_analytes.id` (misma organización) |
| comparator | text | — | no | INGRESO | `check in ('<','>')` o `null` |
| numeric_value | numeric | `unit` | cond. | INGRESO | si el analito es `numerico` |
| qualitative_value | text | — | cond. | INGRESO | si es `cualitativo`; nunca se grafica como número |
| unit | text | — | cond. | INGRESO | obligatorio si hay `numeric_value`; precisión según informe |
| reference_low | numeric | `unit` | no | INGRESO | |
| reference_high | numeric | `unit` | no | INGRESO | |
| reference_text | text | — | no | INGRESO | texto de referencia tal como el informe |
| analytical_method | text | — | no | INGRESO | |
| observations | text | — | no | INGRESO | |
| origin | text | — | sí | SISTEMA | `informado` (default) o `calculado` |
| calculation_method_id | uuid | — | cond. | SISTEMA | obligatorio si `calculado`; método `aprobado` |

---

## 6. Planes alimentarios y documentos

### nutrition_plans — (C)(O)(P)

Contenedor; el contenido vive en las versiones.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| consultation_id | uuid | — | no | INGRESO | consulta que lo origina |
| title | text | — | sí | INGRESO | |

### nutrition_plan_versions — (C)(O)(P)

`unique (plan_id, version_number)`. Una versión `entregado` es inmutable (§13).

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| plan_id | uuid | — | sí | SISTEMA | FK compuesta `(patient_id, plan_id) → nutrition_plans` |
| version_number | int | — | sí | SISTEMA | correlativo por plan |
| status | text | — | sí | SISTEMA | `borrador`, `pendiente_revision`, `aprobado`, `entregado`, `reemplazado`, `archivado`. Sin `UPDATE` directo (privilegio por columna): `borrador ↔ pendiente_revision → aprobado` y `→ archivado` vía RPC `cambiar_estado_plan`; `aprobado → entregado` (y la anterior `→ reemplazado`) solo vía `marcar_plan_entregado`; el trigger `private.enforce_state_transition()` valida la transición (`permisos.md` §3.1) |
| plan_date | date | — | sí | INGRESO | fecha clínica del plan |
| objective | text | — | no | INGRESO | |
| energy_kcal_day | numeric | kcal/día | no | INGRESO | opcional; sugerido desde la consulta |
| protein_g_day | numeric | g/día | no | INGRESO | |
| carbs_g_day | numeric | g/día | no | INGRESO | |
| fat_g_day | numeric | g/día | no | INGRESO | |
| exchanges_distribution | text | — | no | INGRESO | distribución de intercambios (Excel Garavaglia externo) |
| exchanges_document_id | uuid | — | no | INGRESO | FK `documents.id` (archivo de intercambios) |
| indications | text | — | no | INGRESO | |
| food_guide | text | — | no | INGRESO | guía alimentaria final |
| complementary_menu | text | — | no | INGRESO | menú complementario en texto |
| weekly_menu_id | uuid | — | no | INGRESO | FK `weekly_menus.id` como alternativa al texto |
| meal_template_id | uuid | — | no | INGRESO | FK `meal_templates.id` si parte de un plan base |
| external_pdf_document_id | uuid | — | no | INGRESO | PDF externo |
| delivered_document_id | uuid | — | cond. | SISTEMA | obligatorio si `entregado`; PDF entregado, inmutable |
| approved_at | timestamptz | — | cond. | SISTEMA | |
| approved_by | uuid | — | cond. | SISTEMA | |
| delivered_at | timestamptz | — | cond. | SISTEMA | |
| delivered_by | uuid | — | cond. | SISTEMA | |
| replaced_by_version_id | uuid | — | no | SISTEMA | FK a la versión que la reemplaza |

### documents — (C)(O)(P)

Archivos de paciente en el bucket privado `patient-files` (§15).

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| document_type | text | — | sí | INGRESO | `adjunto_consulta`, `estudio`, `derivacion`, `plan`, `intercambios`, `carnet`, `informe_evolucion`, `informe_antropometria`, `comparativa_estudios`, `menu`, `otro` |
| title | text | — | sí | INGRESO | |
| document_date | date | — | sí | INGRESO | fecha clínica del documento |
| consultation_id | uuid | — | no | INGRESO | |
| laboratory_study_id | uuid | — | no | INGRESO | |
| observations | text | — | no | INGRESO | |
| storage_bucket | text | — | sí | SISTEMA | `patient-files` |
| storage_path | text | — | sí | SISTEMA | `{organization_id}/{patient_id}/{document_id}.{ext}`; `unique (storage_bucket, storage_path)` |
| size_bytes | int | bytes | sí | SISTEMA | `check (> 0)` y ≤ límite del bucket |
| mime_type | text | — | sí | SISTEMA | lista permitida (ver `permisos.md` §5) |
| checksum_sha256 | text | — | no | SISTEMA | integridad del PDF entregado |
| version_number | int | — | sí | SISTEMA | default 1 |
| previous_version_id | uuid | — | no | SISTEMA | FK `documents.id` |
| delivered_at | timestamptz | — | no | SISTEMA | entregado = inmutable |
| snapshot | jsonb | — | no | SISTEMA | snapshot inmutable de los datos y columnas usados para generar un informe/carnet (§07, §15) |

Autor = `created_by`.

---

## 7. Agenda y recursos del consultorio

### appointments — (C)(O)(P)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| professional_id | uuid | — | sí | INGRESO | FK `profiles.id` |
| starts_at | timestamptz | — | sí | INGRESO | |
| ends_at | timestamptz | — | sí | INGRESO | `check (ends_at > starts_at)`; default `starts_at + default_appointment_minutes` |
| appointment_type | text | — | sí | INGRESO | `primera`, `control`, `antropometria`, `combinada`, `otro` |
| status | text | — | sí | INGRESO | `programado` (default), `confirmado`, `realizado`, `ausente`, `cancelado` |
| notes | text | — | no | INGRESO | notas **administrativas** (las ve el rol administrativo: no cargar datos clínicos) |

Duración: SISTEMA en vista (`ends_at − starts_at`). Superposición: restricción de exclusión.

### meal_templates — (C)(O)

Planes base (§14). Versiones vía `parent_template_id`.

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| parent_template_id | uuid | — | no | SISTEMA | FK `meal_templates.id` (versión anterior / origen) |
| version_number | int | — | sí | SISTEMA | default 1 |
| name | text | — | sí | INGRESO | |
| objective | text | — | no | INGRESO | |
| energy_kcal_day | numeric | kcal/día | no | INGRESO | opcional |
| category | text | — | no | INGRESO | |
| preferences | text | — | no | INGRESO | |
| restrictions | text | — | no | INGRESO | |
| tags | text[] | — | no | INGRESO | |
| storage_path | text | — | no | INGRESO | documento en `org-resources` |

Nunca se asigna por IMC automáticamente.

### weekly_menus — (C)(O)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| name | text | — | sí | INGRESO | |
| category | text | — | no | INGRESO | |
| hide_quantities | bool | — | sí | INGRESO | `true` = menú complementario sin gramajes ni calorías visibles; default `false` |
| notes | text | — | no | INGRESO | |
| tags | text[] | — | no | INGRESO | |

### weekly_menu_items — (C sin `archived_at`)(O)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| weekly_menu_id | uuid | — | sí | SISTEMA | FK |
| day_of_week | int | — | sí | INGRESO | `check (between 1 and 7)`, 1 = lunes |
| meal_type | text | — | sí | INGRESO | `desayuno`, `almuerzo`, `merienda`, `cena`, `colacion` |
| preparation | text | — | no | INGRESO | |
| ingredients | text | — | no | INGRESO | |
| notes | text | — | no | INGRESO | |

### recipes — (C)(O)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| name | text | — | sí | INGRESO | |
| recipe_scope | text | — | sí | INGRESO | `clinico` o `comercial` (§14: separar recetario clínico de producción comercial) |
| yield_quantity | numeric | `yield_unit` | no | INGRESO | rendimiento |
| yield_unit | text | — | no | INGRESO | |
| servings | numeric | porciones | no | INGRESO | |
| procedure | text | — | no | INGRESO | |
| storage_instructions | text | — | no | INGRESO | conservación |
| allergens | text[] | — | no | INGRESO | |
| restrictions | text[] | — | no | INGRESO | |
| photo_paths | text[] | — | no | INGRESO | rutas en `org-resources` |
| energy_kcal_per_serving | numeric | kcal | no | INGRESO | solo datos validados; no se inventa composición |
| protein_g_per_serving | numeric | g | no | INGRESO | |
| carbs_g_per_serving | numeric | g | no | INGRESO | |
| fat_g_per_serving | numeric | g | no | INGRESO | |
| fiber_g_per_serving | numeric | g | no | INGRESO | |
| nutrition_source | text | — | cond. | INGRESO | obligatorio si hay datos nutricionales |
| nutrition_validated | bool | — | sí | INGRESO | default `false` |
| tags | text[] | — | no | INGRESO | |

Escalado de cantidades: SISTEMA en la UI, no se guarda.

### recipe_ingredients — (C sin `archived_at`)(O)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| recipe_id | uuid | — | sí | SISTEMA | FK |
| position | int | — | sí | INGRESO | orden |
| ingredient_name | text | — | sí | INGRESO | |
| quantity | numeric | `unit` | no | INGRESO | |
| unit | text | — | no | INGRESO | |
| notes | text | — | no | INGRESO | |

### library_resources — (C)(O)

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| title | text | — | sí | INGRESO | |
| author | text | — | no | INGRESO | |
| year | int | — | no | INGRESO | |
| category | text | — | sí | INGRESO | `clinica`, `deporte`, `antropometria`, `celiaquia`, `diabetes`, `lipidos`, `cardiovascular`, `suplementacion`, `educacion`, `recetas`, `guias` |
| tags | text[] | — | no | INGRESO | |
| description | text | — | no | INGRESO | |
| reference | text | — | no | INGRESO | cita bibliográfica |
| storage_path | text | — | no | INGRESO | archivo en `org-resources` |
| external_url | text | — | no | INGRESO | |
| license_notes | text | — | no | INGRESO | respetar licencias |

---

## 8. Auditoría

### audit_logs — (O, sin columnas C)

Append-only. Solo la escriben triggers y RPCs (ver `permisos.md` §6).

| columna | tipo Postgres | unidad | obligatorio | INGRESO/SISTEMA | notas |
|---|---|---|---|---|---|
| id | uuid | — | sí | SISTEMA | |
| organization_id | uuid | — | sí | SISTEMA | |
| patient_id | uuid | — | no | SISTEMA | paciente afectado, si aplica |
| actor_id | uuid | — | no | SISTEMA | `auth.uid()`; `null` solo para procesos de sistema (migraciones, importación con service role) |
| occurred_at | timestamptz | — | sí | SISTEMA | `default now()` |
| action | text | — | sí | SISTEMA | `insert`, `update`, `archive`, `restore`, `finalize`, `correct`, `approve_method`, `deliver`, `register_document`, `export`, `assign`, `unassign` |
| table_name | text | — | sí | SISTEMA | |
| record_id | uuid | — | sí | SISTEMA | |
| changed_columns | text[] | — | no | SISTEMA | |
| old_values | jsonb | — | no | SISTEMA | valores anteriores de las columnas cambiadas (snapshot) |
| new_values | jsonb | — | no | SISTEMA | valores nuevos |
| reason | text | — | cond. | SISTEMA | obligatorio para `correct` (lo pasa la RPC `corregir_registro`) |

---

## 9. Vistas previstas (no son tablas)

| vista | contenido |
|---|---|
| `v_patient_list` | paciente + edad, primera/última consulta, próximo turno (listado) |
| `v_patient_evolution` | una fila por consulta con peso, talla, IMC, cintura, cadera, ICC, Omron y derivados (Evolución y Carnet) |
| `v_goal_progress` | objetivo + valor inicial, último valor compatible (con fecha) y distancia |
| `v_plan_current_version` | versión vigente de cada plan |

Las vistas se crean con `security_invoker = true` para que respeten la RLS de las tablas base.
