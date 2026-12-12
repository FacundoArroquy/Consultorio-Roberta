# Catálogo de fórmulas — Consultorio NutriFree (T0.5)

Fuente única: `Prompt_maestro_Consultorio_NutriFree.pdf` v1.0 (09/12/2026), §05 (p. 6), §08 (p. 9), §09 (p. 10), §10 (p. 11), §11 (p. 12), §12 (p. 13) y §17 (p. 18).

Reglas de este documento:

- Las fórmulas se copian **literalmente** del PDF. No se agregan coeficientes, constantes, puntos de corte ni clasificaciones que el PDF no da.
- Si el PDF no da la fórmula, se dice explícitamente: *"el PDF no especifica la fórmula; bloqueada hasta recibir el Excel/fuente"*.
- Lo que no viene del PDF y es una **decisión técnica propuesta** (redondeo, códigos de error, tolerancia de tests) se marca como *Propuesta técnica — validar*.
- Ejemplos en formato AR (coma decimal). Todos los números son sintéticos.
- Pendientes referenciados a [`docs/plan/pendientes-profesional.md`](plan/pendientes-profesional.md).

---

## 1. Reglas generales (PDF §10 "Reglas de precisión", p. 11)

Texto del PDF: *"Guardar precisión original, redondear solo para mostrar: peso, talla, perímetros, pliegues e IMC a 1 decimal; ICC a 2; composición kg hasta 2; laboratorio según informe. NULL si falta dato, validar unidades y denominadores."*

| Regla | Aplicación |
|---|---|
| Precisión completa al guardar | Se guarda el valor sin redondear (Postgres `numeric`, TS `number`). Nunca se persiste un valor redondeado para mostrar. |
| Redondeo solo en la vista | Un único helper de formato (`formatClinical(valor, magnitud)`) en `packages/clinical-calculations`, usado por UI, PDF y gráficos (tooltip). |
| Decimales para mostrar | peso, talla, perímetros, pliegues, IMC → 1; ICC → 2; composición en kg → hasta 2; laboratorio → según informe (se muestra como lo cargó la profesional). |
| Faltante → NULL | Si falta cualquier variable obligatoria, el resultado es `NULL` (no 0). En la vista se muestra "—" (PDF §06: *"Datos faltantes como guion, no cero"*). |
| Validar unidades | Cada variable tiene unidad esperada. Unidad distinta → error `UNIT_INCOMPATIBLE`; **no se convierte en silencio**. |
| Validar denominadores | Denominador 0 → error (`ZERO_DENOMINATOR`), nunca `Infinity`/`NaN`. |
| Sin clasificación adulta en menores | PDF §10: *"No aplicar clasificación adulta a menores."* El PDF no define ninguna clasificación de IMC (no hay puntos de corte), así que el catálogo **no incluye clasificación**. |
| Sin prescripción ni diagnóstico automático | PDF §05/§12: no calcular prescripción, no diagnosticar automáticamente. |

**Magnitudes sin decimales definidos por el PDF** (⚠️ *Propuesta técnica — validar con la profesional*):

| Magnitud | Propuesta | Motivo |
|---|---|---|
| Σ6 / Σ8 (mm) | 1 decimal | Son suma de pliegues, que el PDF muestra a 1 decimal. |
| Δ absoluta | Mismos decimales que el indicador | Δ peso a 1, Δ ICC a 2, etc. |
| Δ % | 2 decimales | Es lo que muestra el caso sintético del PDF (*"−5,88 %"*, p. 18). |
| Grasa %, músculo % Omron | 1 decimal | No especificado. |
| g/kg | 2 decimales | No especificado. |
| % energético | 1 decimal | No especificado. |
| Modo de redondeo | Mitad alejándose de cero (half away from zero) | El PDF no lo define. Coincide con `round(numeric)` de Postgres y con `Intl.NumberFormat('es-AR')` (default `halfExpand`). Evita diferencias entre informe PDF y pantalla. |

Estas propuestas figuran como pregunta abierta en [`plan/pendientes-profesional.md`](plan/pendientes-profesional.md) → "Preguntas abiertas de Fase 0".

---

## 2. Dónde se calcula

Cada fórmula aprobada vive en **dos lugares** con la misma definición, y ambos se prueban con **los mismos casos** (archivo compartido de fixtures, ver [`plan-pruebas.md`](plan-pruebas.md) §2).

| Capa | Ubicación | Qué hace |
|---|---|---|
| Postgres (fuente de verdad persistida) | `supabase/migrations/` — triggers `BEFORE INSERT OR UPDATE` (`private.compute_<tabla>_derived()`, `SECURITY INVOKER`) para todos los derivados persistidos, aunque las variables estén en la misma fila: el trigger escribe también `calc_snapshot` (método + versión) y verifica que el método esté `aprobado` (igual que `erd.md` §1). No se usan columnas `GENERATED`. Funciones SQL para lo que se calcula en vistas | Garantiza que el valor derivado guardado no puede ser manipulado desde el cliente. |
| TypeScript | `packages/clinical-calculations` — funciones puras, sin I/O, una por `id`+`versión` | Vista previa en formularios, gráficos, comparativas y PDF. |

Asignación propuesta (los nombres exactos de tablas/columnas los fija [`erd.md`](erd.md) / [`diccionario-datos.md`](diccionario-datos.md)):

| Fórmula | Postgres (tabla.columna según `diccionario-datos.md`) | TS |
|---|---|---|
| `imc`, `icc` | Consultas: `body_measurements.bmi` y `body_measurements.waist_hip_ratio` (trigger; peso, talla, cintura y cadera en la misma fila). Antropometría: `anthropometry_assessments.bmi` y `anthropometry_assessments.waist_hip_ratio`, por trigger desde `anthropometry_measurements` (sitios `peso`, `talla`, `perimetro_cintura_minima`, `perimetro_cadera_maxima`). | Sí |
| `omron_masa_grasa_kg`, `omron_masa_libre_grasa_kg` | `bioimpedance_assessments.fat_mass_kg` y `bioimpedance_assessments.fat_free_mass_kg` (trigger; usan `weight_kg` de la misma fila). | Sí |
| `omron_masa_muscular_kg` | `bioimpedance_assessments.muscle_mass_kg` por trigger, solo si el modelo del equipo tiene `muscle_pct_compatible = true` en `organizations.bioimpedance_devices` (configuración que edita solo `admin`) y el método está `aprobado` (⚠️ Pendiente profesional (#4)). | Sí |
| `sum6_pliegues`, `sum8_pliegues` | `anthropometry_assessments.sum_6_skinfolds_mm` y `anthropometry_assessments.sum_8_skinfolds_mm`, por trigger sobre `anthropometry_measurements` (los pliegues están en filas distintas, no puede ser columna generada). | Sí |
| `perimetro_corregido` | Solo dentro de la función del método que lo requiera; si se guarda, va a `anthropometry_results` con `result_type = 'perimetro_corregido'` + `site`. | Sí |
| `delta_abs`, `delta_pct`, `delta_pp` | **No se persisten**: dependen de la referencia elegida en la vista (inicial / anterior / elegida). Se calculan en TS (`summarizeEvolution`) sobre las filas de la vista `v_patient_evolution`, que solo unifica mediciones por consulta. | Sí |
| `distancia_objetivo` | No se persiste: vista `v_goal_progress` sobre `clinical_goals` (panel de objetivos). Las tarjetas de Evolución la calculan en TS (`goalDistance`) sobre el último valor del período filtrado; con rango no se calcula (P3). | Sí |
| `macro_g_kg`, `pct_energetico` | Columnas SISTEMA de `consultations` (trigger): `protein_g_per_kg`, `carbs_g_per_kg`, `fat_g_per_kg` (con `reference_weight_kg`) y `protein_pct_energy`, `carbs_pct_energy`, `fat_pct_energy` (con `energy_kcal_day`). Son valores para mostrar junto a los requerimientos cargados, **no** prescripción. | Sí |
| `energia_nutriente_kcal` | No se persiste: paso intermedio de `pct_energetico` dentro del mismo trigger. | Sí |
| `edad_en_fecha` | Función SQL `immutable`; la usan los triggers que completan `consultations.age_years_at_consultation`, `body_measurements.age_years_at_measurement` y `anthropometry_assessments.age_years_at_assessment`, y la vista `v_patient_list`. Ver Pregunta abierta "regla de edad exacta" en `plan/pendientes-profesional.md` (el diccionario la guarda como años decimales). | Sí |
| `dias_entre_controles` | Solo TS: la vista `v_patient_evolution` entrega las fechas y Evolución calcula los días. | Sí |
| `indice_cintura_talla` | Sin columna hasta su aprobación (⚠️ Pendiente profesional (#6)). | Sí (bloqueada) |
| `no_hdl`, `homa_ir_mgdl`, `homa_ir_mmol` | Fila en `laboratory_results` con `origin = 'calculado'` y `calculation_method_id`, solo cuando el método esté `aprobado` (⚠️ Pendiente profesional (#6)). | Sí (bloqueada) |

Reglas de implementación:

- En Postgres los divisores usan `NULLIF(x, 0)` **solo** si además hay un `CHECK (x > 0)` que impide guardar el 0 (ej. `body_measurements.height_cm > 0`); así el 0 se rechaza al guardar y no queda un NULL silencioso.
- Valores negativos se rechazan con `CHECK (x >= 0)` / `> 0` en la tabla y con Zod (`packages/validation`) en el formulario. La validación de servidor es la que manda.
- En TS cada función devuelve un resultado tipado: `{ ok: true, value, methodId, version } | { ok: false, error }` (*Propuesta técnica*). `value` puede ser `null` cuando falta un dato (no es error).
- Tolerancia de comparación entre Postgres (`numeric`) y TS (`double`) en tests: `|a − b| ≤ 1e-9` sobre el valor sin redondear; igualdad exacta sobre el valor formateado.

### Códigos de error (*Propuesta técnica — validar*)

| Código | Cuándo |
|---|---|
| `MISSING_INPUT` | No es error visible: el resultado es `NULL` y se muestra "—". Se usa solo internamente para explicar el NULL en tooltips. |
| `ZERO_DENOMINATOR` | Talla 0, cadera 0, referencia 0 en Δ%, peso de referencia 0, VCT 0. |
| `NEGATIVE_VALUE` | Cualquier medición física negativa (peso, talla, perímetros, pliegues, %, gramos). |
| `UNIT_INCOMPATIBLE` | La unidad recibida no es la esperada (ej. talla en m en `imc`, colesterol en mmol/L y HDL en mg/dL en `no_hdl`). |
| `METHOD_NOT_APPROVED` | Se intenta ejecutar un método cuyo estado en `calculation_methods` no es `aprobado`. |
| `AGE_OUT_OF_RANGE` | La edad a la fecha de evaluación está fuera de las restricciones del método. |
| `INCOMPATIBLE_SERIES` | Δ entre valores de métodos/versiones/unidades distintos (PDF §09: *"No unir métodos diferentes en una misma serie continua."*). |

---

## 3. Registro y versionado de métodos (`calculation_methods`)

PDF §11 "Registro de métodos" (p. 12): *"ID, nombre, autor, publicación, año, versión, variables, unidades, coeficientes, restricciones, población, precisión, estado, fecha y profesional aprobador. Estados: pendiente, validación, aprobado, obsoleto. Solo aprobados ejecutables. Conservar método y versión de cada resultado histórico."*

Reglas:

1. **Identidad** = `id` estable de este catálogo (ej. `imc`) + `version` (`v1`, `v2`, …). El par es único.
2. **Estados**: `pendiente` → `validacion` → `aprobado` → `obsoleto`. Solo `aprobado` es ejecutable. El chequeo se hace **en los dos lados**: en TS (antes de calcular) y en Postgres (trigger/RPC rechaza con `METHOD_NOT_APPROVED`).
3. **Aprobar** solo lo puede hacer propietario/admin (PDF §15: *"Catálogo de métodos clínicos con aprobación restringida"*). Se registran fecha y profesional aprobador, y queda en `audit_logs`.
4. **Cambio de fórmula, coeficiente, unidad o redondeo de cálculo = nueva versión.** La versión anterior pasa a `obsoleto`, nunca se borra ni se edita.
5. **Cada resultado guarda método + versión** (`calc_snapshot` en columnas derivadas; `calculation_method_id` + `method_version` en `anthropometry_results`; `calculation_method_id` en `laboratory_results`). Los resultados históricos **no se recalculan** con una versión nueva. Si se quiere recalcular, se crea un resultado nuevo con la versión nueva y ambos quedan visibles.
6. **Series**: gráficos y Δ no mezclan versiones ni métodos distintos en la misma serie continua.
7. **Resultados externos** (PDF §09 "composición avanzada"): se guardan con método, versión, fuente y unidad tal como los informa la fuente; no se ejecutan, por eso pueden cargarse aunque el método esté `pendiente`.
8. **Seed inicial**: las fórmulas del §10 se cargan como `aprobado` en `v1` con referencia "Especificación v1.0 §10". Su aprobación formal (fecha + profesional) queda sujeta al cierre de Fase 0 por la profesional. Las del §11/§12 opcionales se cargan como `pendiente`.

---

## 4. Fórmulas aprobadas (PDF §10)

### 4.1 `imc` — Índice de masa corporal · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `IMC = peso kg / (talla cm / 100)²` |
| Variables | `peso` (kg), `talla` (cm) |
| Resultado | kg/m² |
| Mostrar | 1 decimal |
| Validaciones | peso > 0; talla > 0 (talla 0 → `ZERO_DENOMINATOR`); negativos → `NEGATIVE_VALUE`; talla en m → `UNIT_INCOMPATIBLE`; faltante → NULL |
| Notas | Sin clasificación (el PDF no da cortes y prohíbe clasificación adulta en menores). La talla anterior puede sugerirse pero debe confirmarse (PDF §05). |
| Caso | peso 80 kg, talla 180 cm → 80 / 1,8² = 80 / 3,24 = 24,691358… → **24,7** |

### 4.2 `icc` — Índice cintura/cadera · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `ICC = cintura cm / cadera cm` |
| Variables | `cintura` (cm), `cadera` (cm) |
| Resultado | adimensional |
| Mostrar | 2 decimales |
| Validaciones | cadera es opcional (PDF §05: *"ICC si hay cadera"*): sin cadera → NULL; cadera 0 → `ZERO_DENOMINATOR`; negativos → `NEGATIVE_VALUE` |
| Caso | cintura 80 cm, cadera 100 cm → 80 / 100 = **0,80** |

### 4.3 `delta_abs` — Diferencia absoluta · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `Δ = actual − referencia` |
| Variables | `actual`, `referencia` (misma magnitud, unidad, método y versión) |
| Resultado | unidad del indicador |
| Mostrar | decimales del indicador (*Propuesta*) |
| Validaciones | unidad/método distinto → `INCOMPATIBLE_SERIES`; faltante → NULL. Referencia = inicial, anterior o elegida (PDF §06). |
| Caso | peso actual 80 kg, referencia 85 kg → 80 − 85 = **−5 kg** (se muestra "−5,0 kg") |

### 4.4 `delta_pct` — Diferencia porcentual · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `Δ% = 100 × (actual − referencia) / referencia`, *"si referencia no es cero"* |
| Variables | `actual`, `referencia` (misma unidad/método) |
| Resultado | % |
| Mostrar | 2 decimales (*Propuesta*, según ejemplo del PDF) |
| Validaciones | referencia 0 → `ZERO_DENOMINATOR` (se muestra "—"); **no se aplica a indicadores que ya son porcentaje** (grasa %, músculo %): para esos se usa `delta_pp`. |
| Caso | 100 × (80 − 85) / 85 = −500 / 85 = −5,882352… → **−5,88 %** |

### 4.5 `delta_pp` — Diferencia en puntos porcentuales · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | *"Para porcentajes corporales, diferencia absoluta en puntos porcentuales."* → `Δpp = actual % − referencia %` |
| Variables | `actual` (%), `referencia` (%) |
| Resultado | puntos porcentuales (pp) |
| Mostrar | 1 decimal, sufijo "pp" (nunca "%") |
| Validaciones | ambos deben ser %; faltante → NULL |
| Caso | grasa 30 % → 27 % → 27 − 30 = **−3 pp** (y **no** −10 %, que sería 100 × (27 − 30) / 30) |

### 4.6 `distancia_objetivo` — Distancia al objetivo · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `Distancia al objetivo = actual − objetivo`, *"sin juicio automático"* |
| Variables | `actual`, `objetivo` (misma unidad; objetivo numérico) |
| Resultado | unidad del indicador |
| Validaciones | objetivo cualitativo o rango → no se calcula (PDF §07: *"calcular distancia al objetivo si es numérico"*); sin colores de éxito/fracaso ni predicción de fechas (PDF §06). |
| Caso | peso actual 80 kg, objetivo 75 kg → **5 kg** (se muestra "5,0 kg") |

> Nota: el PDF admite "valor objetivo o rango" (§07) pero solo da la fórmula para un valor. La distancia a un rango **no está especificada** → no se calcula hasta definirla con la profesional (pregunta abierta en `plan/pendientes-profesional.md`).

### 4.7 `omron_masa_grasa_kg` — Masa grasa (estimación Omron) · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `Masa grasa kg = peso × grasa % / 100` |
| Variables | `peso` (kg, el peso asociado a la medición Omron), `grasa_pct` (%) |
| Resultado | kg |
| Mostrar | hasta 2 decimales; etiqueta "Estimación Omron" |
| Validaciones | grasa % entre 0 y 100; negativos → `NEGATIVE_VALUE`; faltante → NULL |
| Notas | No se mezcla con masa grasa antropométrica en la misma serie (PDF §06). |
| Caso | peso 80 kg, grasa 25 % → 80 × 25 / 100 = **20,00 kg** |

### 4.8 `omron_masa_libre_grasa_kg` — Masa libre de grasa (Omron) · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `Masa libre de grasa = peso − masa grasa` |
| Variables | `peso` (kg), `masa_grasa` (kg, de `omron_masa_grasa_kg` v1 **sin redondear**) |
| Resultado | kg |
| Mostrar | hasta 2 decimales; etiqueta "Estimación Omron" |
| Caso | 80 − 20 = **60,00 kg**. Caso de precisión: peso 72,35 kg, grasa 31,7 % → masa grasa 22,93495 → "22,93"; libre de grasa 72,35 − 22,93495 = 49,41505 → "49,42" |

### 4.9 `omron_masa_muscular_kg` — Masa muscular (Omron) · v1 · ⚠️ Pendiente profesional (#4 de pendientes-profesional.md)

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `Masa muscular kg = peso × músculo % / 100` *"únicamente si el equipo informa porcentaje compatible"* |
| Variables | `peso` (kg), `musculo_pct` (%) |
| Resultado | kg |
| Estado | La fórmula está dada, pero **queda bloqueada** hasta confirmar el modelo exacto del equipo Omron y si su "músculo esquelético %" es compatible con esa conversión (PDF §05: *"solo si el modelo Omron permite esa conversión"*). Mientras tanto se guarda y muestra solo el % tal como lo informa el equipo. |
| Validaciones | modelo sin `muscle_pct_compatible = true` en `organizations.bioimpedance_devices` → no se calcula (`METHOD_NOT_APPROVED`) |
| Caso (para cuando se habilite) | peso 80 kg, músculo 35 % → 80 × 35 / 100 = **28,00 kg** |

> Nivel de grasa visceral: **no es una fórmula**. PDF §05: *"No convertir nivel visceral a kg o porcentaje."* Se guarda y grafica tal cual.

### 4.10 `sum6_pliegues` — Σ6 pliegues ISAK · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `Σ6 = tríceps + subescapular + supraespinal + abdominal + muslo anterior + pantorrilla medial` *"Todas en mm."* |
| Variables | los 6 pliegues (mm), valor final elegido de cada sitio |
| Resultado | mm |
| Mostrar | 1 decimal (*Propuesta*) |
| Validaciones | si falta **cualquiera** de los 6 → NULL (PDF §09: *"Si falta un pliegue, no calcular la sumatoria correspondiente."*); **no completar con cero**; negativos → `NEGATIVE_VALUE`; unidad ≠ mm → `UNIT_INCOMPATIBLE` |
| Caso | 10 + 12 + 14 + 16 + 18 + 20 = **90 mm** (asignación de valores a sitios en [`plan-pruebas.md`](plan-pruebas.md) §2) |

### 4.11 `sum8_pliegues` — Σ8 pliegues ISAK · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `Σ8 = Σ6 + bíceps + cresta ilíaca` *"Todas en mm."* |
| Variables | los 6 de Σ6 + `biceps` (mm) + `cresta_iliaca` (mm) |
| Resultado | mm |
| Mostrar | 1 decimal (*Propuesta*) |
| Validaciones | igual que Σ6; si falta bíceps o cresta ilíaca → Σ8 NULL pero Σ6 se calcula igual |
| Caso | 90 + 8 + 15 = **113 mm** |

### 4.12 `perimetro_corregido` — Perímetro corregido · v1 · ✅ aprobada (uso restringido)

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `Perímetro corregido cm = perímetro cm − π × pliegue mm / 10` |
| Variables | `perimetro` (cm), `pliegue` (mm) del sitio correspondiente |
| Resultado | cm |
| Mostrar | 1 decimal |
| Restricción | PDF: *"Aplicar solo cuando la ecuación validada especifique ese sitio y corrección."* No se muestra como resultado independiente; solo lo invoca un método aprobado que lo requiera. Hoy ninguno lo requiere (Lee está bloqueado). |
| Validaciones | negativos → `NEGATIVE_VALUE`; resultado ≤ 0 → error (*Propuesta*); π = `Math.PI` / `pi()` de Postgres (precisión completa) |
| Caso | perímetro 30 cm, pliegue 10 mm → 30 − π × 10 / 10 = 30 − 3,14159… = 26,858407… → **26,9 cm** |

### 4.13 `macro_g_kg` — Gramos por kilo · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `g/kg = gramos diarios / peso de referencia explícito` |
| Variables | `gramos_dia` (g/día), `peso_referencia` (kg) |
| Resultado | g/kg/día |
| Mostrar | 2 decimales (*Propuesta*) |
| Validaciones | el peso de referencia debe estar **elegido explícitamente** (no se toma el último peso en forma implícita); sin peso → NULL; peso 0 → `ZERO_DENOMINATOR` |
| Notas | No reemplaza el cálculo externo Garavaglia (PDF §05/§13). |
| Caso | proteínas 120 g/día, peso de referencia 80 kg → 120 / 80 = **1,50 g/kg** |

### 4.14 `energia_nutriente_kcal` — Energía convencional por macronutriente · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | *"Energía convencional: proteína × 4, hidratos disponibles × 4, grasas × 9 kcal."* |
| Variables | `gramos` (g/día), `nutriente` ∈ {proteína, hidratos disponibles, grasas} |
| Resultado | kcal/día |
| Validaciones | otro nutriente (ej. fibra, alcohol) → no se calcula: el PDF no da factor |
| Caso | proteína 100 g → 400 kcal; hidratos 250 g → 1000 kcal; grasas 60 g → 540 kcal |

### 4.15 `pct_energetico` — Porcentaje energético · v1 · ✅ aprobada

| Campo | Valor |
|---|---|
| Fórmula (PDF p. 11) | `% energético = kcal del nutriente / VCT × 100` |
| Variables | `kcal_nutriente` (kcal/día, de `energia_nutriente_kcal`), `vct` (kcal/día, cargado por la profesional) |
| Resultado | % |
| Mostrar | 1 decimal (*Propuesta*) |
| Validaciones | VCT 0 → `ZERO_DENOMINATOR`; VCT faltante → NULL. Si la suma de % no da 100 **no es error**: se muestra la discrepancia (PDF: *"No reemplazar cálculo externo; documentar discrepancias."*). |
| Caso | VCT 2000 kcal: proteína 400 / 2000 × 100 = **20,0 %**; hidratos 1000 → **50,0 %**; grasas 540 → **27,0 %**; suma 97,0 % → se muestra aviso de discrepancia (3,0 pp) sin corregir nada |

### 4.16 Auxiliares de fecha (no son fórmulas clínicas)

El PDF pide "edad en fecha de consulta" (§05), "edad a la fecha" (§08), "edad exacta a fecha de evaluación" (§11) y "días entre controles" (§06), pero **no define la regla de cálculo**. Se proponen como convención de calendario (⚠️ *Propuesta técnica — validar*):

| id | Definición propuesta | Caso |
|---|---|---|
| `edad_en_fecha` v1 | Años cumplidos a la fecha clínica (no a la fecha de carga), zona `America/Argentina/Buenos_Aires`. Nacido un 29/02 cumple el 01/03 en años no bisiestos. | Nac. 12/12/2008: al 11/12/2026 → 17; al 12/12/2026 → 18 |
| `dias_entre_controles` v1 | Diferencia en días calendario entre fechas clínicas. | 01/10/2026 → 15/10/2026 = 14 días |

La "edad exacta" para pediatría (años decimales o meses) **no está definida** y queda bloqueada con `pediatria` (#5).

---

## 5. Fórmulas bloqueadas (PDF §10 opcional, §11, §12)

Se registran en `calculation_methods` con estado `pendiente`. **No se ejecutan.** Cualquier intento → `METHOD_NOT_APPROVED`. Mientras tanto, cuando corresponda, se permite cargar el **resultado externo** (PDF §09).

### 5.1 `indice_cintura_talla` · v1 · ⚠️ Pendiente profesional (#6 de pendientes-profesional.md)

- Fórmula (PDF p. 11): `Índice cintura/talla = cintura cm / talla cm` *"(opcional pendiente de aprobación)"*.
- Variables: cintura (cm), talla (cm). Resultado adimensional. Decimales para mostrar: el PDF no los define.
- Caso (para cuando se apruebe): 80 / 180 = 0,4444…
- Sin puntos de corte ni clasificación (el PDF no los da).

### 5.2 `no_hdl` · v1 · ⚠️ Pendiente profesional (#6 de pendientes-profesional.md)

- Fórmula (PDF p. 13): `No HDL = colesterol total − HDL (misma unidad)`.
- Validaciones: unidades distintas → `UNIT_INCOMPATIBLE` (no se convierte). Valores con operador `<`/`>` → el PDF no dice qué hacer; **no se calcula** (*Propuesta*).
- No reemplaza un "no HDL" informado por el laboratorio (PDF: *"ni reemplazar resultado original"*).
- Caso (para cuando se apruebe): CT 210 mg/dL, HDL 48 mg/dL → 162 mg/dL.

### 5.3 `homa_ir_mgdl` y `homa_ir_mmol` · v1 · ⚠️ Pendiente profesional (#6 de pendientes-profesional.md)

- Fórmulas (PDF p. 13): `HOMA-IR = glucemia mg/dL × insulina µUI/mL / 405`; *"o glucemia mmol/L × insulina / 22,5"*.
- Restricción: *"Solo datos basales compatibles."* Ambos analitos del mismo estudio/extracción (*Propuesta*).
- Ambigüedad: para la variante mmol/L el PDF no indica la unidad de insulina; se asume µUI/mL **solo como hipótesis a confirmar** (pregunta abierta en `plan/pendientes-profesional.md`).
- Sin interpretación ni diagnóstico (PDF: *"No diagnosticar automáticamente"*).
- Casos (para cuando se apruebe): 95 mg/dL × 12 µUI/mL / 405 = 2,8148…; 5,3 mmol/L × 12 / 22,5 = 2,8266…

### 5.4 `poortmans_mme` · ⚠️ Pendiente profesional (#1 de pendientes-profesional.md)

- **El PDF no especifica la fórmula; bloqueada hasta recibir el Excel/fuente.**
- PDF p. 12: existe un resultado histórico de masa muscular esquelética de 21,82 kg en un adolescente; hay que recuperar publicación, variante, coeficientes, unidades, población y mediciones completas, y reproducir ese resultado + casos independientes antes de habilitar.
- Caso de aceptación futuro: reproducir 21,82 kg con las mediciones originales (a recuperar).

### 5.5 `masa_adiposa_2` · ⚠️ Pendiente profesional (#1 de pendientes-profesional.md)

- **El PDF no especifica la fórmula; bloqueada hasta recibir el Excel/fuente.**
- PDF p. 12: *"No sustituir por porcentaje de grasa ni asumir modelo de cinco componentes."* Mientras tanto: carga de resultado externo.
- Masa adiposa ≠ masa grasa (PDF §09).

### 5.6 `lee_2000_mm` · ⚠️ Pendiente profesional (#2 de pendientes-profesional.md) — referencia no aprobada

- Ecuación bibliográfica **candidata** (PDF p. 12), copiada literal:
  `MM = H × (0,00744 × Bc² + 0,00088 × Mc² + 0,00441 × Pc²) + 2,4 × S − 0,048 × E + R + 7,8`
- Variables según el PDF: H en m; Bc, Mc, Pc perímetros corregidos en cm; E edad en años; S y R *"según codificación original"*. Fuente citada: Lee et al., AJCN, 2000.
- **No especificado por el PDF** (no completar de memoria): codificación de S y R, qué perímetro y qué pliegue corresponden a Bc, Mc y Pc para `perimetro_corregido`, unidad del resultado, población y rango de edad válidos.
- PDF: *"Confirmar variante, población y coeficientes antes de implementar; no inferir características poblacionales."*

### 5.7 `multicompartimental` · ⚠️ Pendiente profesional (#8 de pendientes-profesional.md)

- **El PDF no especifica la fórmula ni el modelo; bloqueada hasta recibir el Excel/fuente.**
- PDF p. 12: preparar estructura para masa adiposa, muscular, ósea, residual y piel *"si se aprueba el modelo"*; no sumar estimaciones de métodos incompatibles. Barras apiladas solo con modelo completo (PDF §09).
- Bloquea T5.5 (Fase 5). Mientras tanto: carga de resultados externos en `anthropometry_results` (`origin = 'externo'`).

### 5.8 `pediatria_imc_edad` (curvas, percentiles, z-scores) · ⚠️ Pendiente profesional (#5 de pendientes-profesional.md)

- **El PDF no especifica referencia ni algoritmo; bloqueada hasta recibir la fuente.**
- PDF p. 12: *"Curvas IMC/edad, percentiles o z-scores únicamente tras aprobar referencia y algoritmo. No imponer objetivos automáticos en adolescentes."*
- Requiere `edad_en_fecha` exacta (definición pendiente) y restricción de edad en el método → `AGE_OUT_OF_RANGE` fuera del rango aprobado.

### 5.9 `isak_valor_final_auto` (media/mediana de repeticiones y tolerancias) · ⚠️ Pendiente profesional (#3 de pendientes-profesional.md)

- PDF §08 (p. 9): *"Automatizar media/mediana y tolerancias únicamente tras verificar protocolo ISAK."*
- El PDF no dice cuándo usar media o mediana ni cuáles son las tolerancias → bloqueada. Hasta entonces el valor final lo elige la profesional manualmente.

### 5.10 `isak_etm` (error técnico de medición) · ⚠️ Pendiente profesional (#3 de pendientes-profesional.md)

- **El PDF no especifica la fórmula**; lo menciona solo como *"ampliación validada"* (§08, p. 9). Bloqueada.

### Fuera de catálogo

- **Somatotipo**: PDF §09: *"No incluir somatotipo por defecto."* Sin fórmula en el PDF; no se cataloga.
- **Clasificación de IMC / ICC / cintura-talla**: el PDF no da puntos de corte. No se cataloga.
- **Requerimientos / intercambios Garavaglia**: se calculan fuera del sistema (PDF §13). No se catalogan.

---

## 6. Resumen

| id | Versión | Estado |
|---|---|---|
| `imc` | v1 | ✅ aprobada |
| `icc` | v1 | ✅ aprobada |
| `delta_abs` | v1 | ✅ aprobada |
| `delta_pct` | v1 | ✅ aprobada |
| `delta_pp` | v1 | ✅ aprobada |
| `distancia_objetivo` | v1 | ✅ aprobada (solo objetivo numérico puntual) |
| `omron_masa_grasa_kg` | v1 | ✅ aprobada |
| `omron_masa_libre_grasa_kg` | v1 | ✅ aprobada |
| `sum6_pliegues` | v1 | ✅ aprobada |
| `sum8_pliegues` | v1 | ✅ aprobada |
| `perimetro_corregido` | v1 | ✅ aprobada (solo dentro de un método aprobado) |
| `macro_g_kg` | v1 | ✅ aprobada |
| `energia_nutriente_kcal` | v1 | ✅ aprobada |
| `pct_energetico` | v1 | ✅ aprobada |
| `edad_en_fecha`, `dias_entre_controles` | v1 | Auxiliar — convención propuesta, validar |
| `omron_masa_muscular_kg` | v1 | ⚠️ Pendiente profesional (#4) |
| `indice_cintura_talla` | v1 | ⚠️ Pendiente profesional (#6) |
| `no_hdl` | v1 | ⚠️ Pendiente profesional (#6) |
| `homa_ir_mgdl`, `homa_ir_mmol` | v1 | ⚠️ Pendiente profesional (#6) |
| `poortmans_mme` | — | ⚠️ Pendiente profesional (#1) — sin fórmula |
| `masa_adiposa_2` | — | ⚠️ Pendiente profesional (#1) — sin fórmula |
| `lee_2000_mm` | — | ⚠️ Pendiente profesional (#2) — candidata, incompleta |
| `multicompartimental` | — | ⚠️ Pendiente profesional (#8) — sin fórmula |
| `pediatria_imc_edad` | — | ⚠️ Pendiente profesional (#5) — sin algoritmo |
| `isak_valor_final_auto` | — | ⚠️ Pendiente profesional (#3) — sin regla |
| `isak_etm` | — | ⚠️ Pendiente profesional (#3) — sin fórmula |
