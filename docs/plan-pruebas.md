# Plan de pruebas — Consultorio NutriFree (T0.6)

Fuente: `Prompt_maestro_Consultorio_NutriFree.pdf` v1.0, §17 "Contrato de visualización y pruebas" (p. 18), más reglas de §05–§16 que generan casos verificables. Fórmulas y códigos de error: [`formulas.md`](formulas.md).

Reglas:

- **Solo datos sintéticos.** Cero datos reales en tests, seeds, fixtures, capturas o demos (PDF §18: *"No usar datos reales en repositorio, pruebas ni demos."*). Nombres tipo "Paciente Sintético 01", correos `@example.test`, DNI vacío o claramente ficticio. Las contraseñas de usuarios de test viven en el seed local, nunca en este documento.
- Números en formato AR (coma decimal) en "resultado esperado mostrado"; los valores sin redondear se escriben con coma también.
- Donde el caso depende de un pendiente de la profesional: **⚠️ Pendiente profesional (#n)** (ver [`plan/pendientes-profesional.md`](plan/pendientes-profesional.md)).

---

## 1. Tipos de prueba y prefijos

| Prefijo | Herramienta | Ubicación | Qué cubre |
|---|---|---|---|
| `CALC-` | Vitest | `packages/clinical-calculations` | Fórmulas aprobadas, precisión y formato |
| `ERR-` | Vitest | `packages/clinical-calculations`, `packages/validation` | Errores de cálculo y validación de entrada (Zod) |
| `VIS-` | Vitest | `packages/clinical-calculations` (armado de series) | Reglas de gráficos y comparativas |
| `DB-` | pgTAP | `supabase/tests` | Mismos casos de cálculo en Postgres (triggers de derivados), constraints, integridad |
| `RLS-` | pgTAP | `supabase/tests` | Permisos por organización/rol/asignación y acceso cruzado |
| `STO-` | pgTAP + Playwright | `supabase/tests`, `apps/web/e2e` | Storage privado y URLs firmadas |
| `AUD-` | pgTAP | `supabase/tests` | Auditoría |
| `E2E-` | Playwright | `apps/web/e2e` | Flujos integrales del §17 |
| `SEC-` | Playwright / CI | `apps/web/e2e`, pipeline | Fugas en cliente (bundle, localStorage, consola) |

Todas corren en el entorno local Docker (`supabase start` + `supabase db reset` con seed sintético). `pnpm test` agrupa Vitest; pgTAP con `supabase test db`; Playwright contra la app local.

---

## 2. Fixtures compartidas

Los casos `CALC-` y `DB-` leen **el mismo archivo** de fixtures (ej. `packages/clinical-calculations/fixtures/casos-sinteticos.json`), para garantizar que TS y Postgres den lo mismo. Tolerancia: `|TS − PG| ≤ 1e-9` sin redondear; igualdad exacta del texto formateado.

### 2.1 Caso sintético base (PDF §17, p. 18)

Texto del PDF: *"Peso 80 kg, talla 180 cm, cintura 80 cm, cadera 100 cm: IMC 24,7; ICC 0,80. Seis pliegues 10, 12, 14, 16, 18, 20 mm: Σ6 = 90 mm; bíceps 8 y cresta ilíaca 15: Σ8 = 113 mm. Peso previo 85 kg: Δ −5 kg y −5,88 %."*

El PDF no asigna cada valor a un sitio. Se asignan en el orden de la fórmula de Σ6 del §10 (p. 11), con los nombres de sitios del PDF:

| Variable | Valor | Unidad |
|---|---|---|
| Peso | 80 | kg |
| Talla | 180 | cm |
| Cintura | 80 | cm |
| Cadera | 100 | cm |
| Tríceps | 10 | mm |
| Subescapular | 12 | mm |
| Supraespinal | 14 | mm |
| Abdominal | 16 | mm |
| Muslo anterior | 18 | mm |
| Pantorrilla medial | 20 | mm |
| Bíceps | 8 | mm |
| Cresta ilíaca | 15 | mm |
| Peso previo (referencia) | 85 | kg |

Aritmética verificada:

| Resultado | Cálculo | Sin redondear | Mostrado |
|---|---|---|---|
| IMC | 80 / (180 / 100)² = 80 / 1,8² = 80 / 3,24 | 24,691358024691… | **24,7** |
| ICC | 80 / 100 | 0,8 | **0,80** |
| Σ6 | 10 + 12 + 14 + 16 + 18 + 20 | 90 | **90,0 mm** |
| Σ8 | 90 + 8 + 15 | 113 | **113,0 mm** |
| Δ peso | 80 − 85 | −5 | **−5,0 kg** |
| Δ% peso | 100 × (80 − 85) / 85 = −500 / 85 | −5,882352941176… | **−5,88 %** |

(Decimales de Σ y Δ según propuesta de [`formulas.md`](formulas.md) §1.)

### 2.2 Casos sintéticos adicionales

| Fixture | Datos | Uso |
|---|---|---|
| F-OMRON-1 | peso 80 kg, grasa 25 %, músculo 35 %, nivel visceral 9 | Masa grasa / libre de grasa / muscular |
| F-OMRON-2 | peso 72,35 kg, grasa 31,7 % | Redondeo solo al mostrar |
| F-PCORR-1 | perímetro 30 cm, pliegue 10 mm | Perímetro corregido |
| F-MACRO-1 | VCT 2000 kcal; proteína 100 g, hidratos 250 g, grasas 60 g; peso referencia 80 kg; proteína 120 g para g/kg | g/kg, kcal, % energético |
| F-PP-1 | grasa 30 % → 27 % | Puntos porcentuales |
| F-EDAD-1 | nacimiento 12/12/2008 | Edad a la fecha (17/18 años) |

---

## 3. Cálculos aprobados (`CALC-`, Vitest; espejo `DB-` en pgTAP)

| ID | Fórmula | Entrada | Esperado (sin redondear → mostrado) |
|---|---|---|---|
| CALC-001 | `imc` | 80 kg, 180 cm | 24,691358… → "24,7" |
| CALC-002 | `icc` | cintura 80, cadera 100 | 0,8 → "0,80" |
| CALC-003 | `sum6_pliegues` | caso base | 90 → "90,0" |
| CALC-004 | `sum8_pliegues` | caso base | 113 → "113,0" |
| CALC-005 | `delta_abs` | actual 80, ref 85 | −5 → "−5,0 kg" |
| CALC-006 | `delta_pct` | actual 80, ref 85 | −5,882352… → "−5,88 %" |
| CALC-007 | `delta_pp` | 30 % → 27 % | −3 → "−3,0 pp" (**no** "−10 %") |
| CALC-008 | `distancia_objetivo` | actual 80, objetivo 75 | 5 → "5,0 kg"; sin etiqueta de éxito/fracaso |
| CALC-009 | `omron_masa_grasa_kg` | F-OMRON-1 | 20 → "20,00 kg", etiqueta "Estimación Omron" |
| CALC-010 | `omron_masa_libre_grasa_kg` | F-OMRON-1 | 60 → "60,00 kg" |
| CALC-011 | `omron_masa_grasa_kg` + libre | F-OMRON-2 | 22,93495 → "22,93"; 49,41505 → "49,42" (la libre se calcula con la masa grasa **sin redondear**) |
| CALC-012 | `omron_masa_muscular_kg` | F-OMRON-1, modelo marcado compatible | 28 → "28,00 kg" ⚠️ Pendiente profesional (#4): solo se habilita con el modelo confirmado |
| CALC-013 | `perimetro_corregido` | F-PCORR-1 | 26,858407… → "26,9 cm" |
| CALC-014 | `macro_g_kg` | 120 g / 80 kg | 1,5 → "1,50 g/kg" |
| CALC-015 | `energia_nutriente_kcal` | 100 g prot / 250 g HC / 60 g grasa | 400 / 1000 / 540 kcal |
| CALC-016 | `pct_energetico` | F-MACRO-1 | 20,0 % / 50,0 % / 27,0 %; suma 97,0 % → aviso de discrepancia, sin "corregir" |
| CALC-017 | Precisión guardada | caso base | El valor persistido de IMC es 24,691358… (no 24,7) |
| CALC-018 | `edad_en_fecha` | F-EDAD-1 al 11/12/2026 y al 12/12/2026 | 17 y 18 (convención propuesta, validar) |
| CALC-019 | `dias_entre_controles` | 01/10/2026 → 15/10/2026 | 14 |
| CALC-020 | Formato AR | 24,691358 / 0,8 / −5,882352 | "24,7" / "0,80" / "−5,88" con coma decimal |
| CALC-021 | Σ6 sin bíceps | caso base sin bíceps | Σ6 = 90; Σ8 = NULL ("—") |
| CALC-022 | Método/versión | cualquier resultado | Devuelve `methodId` y `version` = `v1` |

`DB-001` … `DB-022`: mismos IDs y fixtures ejecutados contra los triggers de derivados en Postgres (los que se persisten según [`formulas.md`](formulas.md) §2). `DB-` de Δ y `distancia_objetivo` se prueban sobre las vistas que los exponen (`v_patient_evolution`, `v_goal_progress`); g/kg y % energético sobre las columnas SISTEMA de `consultations` (`*_g_per_kg`, `*_pct_energy`); Σ6/Σ8/IMC/ICC de antropometría sobre `anthropometry_assessments`; Omron sobre `bioimpedance_assessments`.

---

## 4. Casos de error (`ERR-`)

PDF §17: *"Talla cero, negativos, dato faltante, unidad incompatible, referencia cero, método no aprobado, edad fuera de validación. No completar con cero. Verificar que 30 % a 27 % sea −3 puntos porcentuales."*

| ID | Caso | Entrada | Esperado (TS) | Esperado (Postgres) |
|---|---|---|---|---|
| ERR-001 | Talla cero | 80 kg, 0 cm | `ZERO_DENOMINATOR`; IMC no se muestra | `INSERT` rechazado por `CHECK (talla > 0)` |
| ERR-002 | Peso negativo | −80 kg, 180 cm | `NEGATIVE_VALUE` | Rechazado por `CHECK` |
| ERR-003 | Pliegue negativo | tríceps −10 mm | `NEGATIVE_VALUE`; Σ6/Σ8 no se calculan | Rechazado por `CHECK` |
| ERR-004 | Perímetro negativo | cintura −80 | `NEGATIVE_VALUE` | Rechazado |
| ERR-005 | Dato faltante (talla) | 80 kg, sin talla | `value = null`, se muestra "—" | `body_measurements.bmi` = NULL |
| ERR-006 | Falta un pliegue de Σ6 | sin abdominal | Σ6 = NULL, Σ8 = NULL; **no** se suma 0 | `anthropometry_assessments.sum_6_skinfolds_mm` y `sum_8_skinfolds_mm` = NULL |
| ERR-007 | Falta cadera | cintura 80, sin cadera | ICC = NULL (no error) | ICC NULL |
| ERR-008 | No completar con cero | formulario con campo vacío | Se guarda NULL, nunca 0 | La columna queda NULL |
| ERR-009 | Unidad incompatible (talla) | talla 1,80 **m** a `imc` | `UNIT_INCOMPATIBLE` (no se convierte) | `body_measurements.height_cm` (la unidad está fijada por la columna); en antropometría `anthropometry_measurements.unit` se deriva del `site` (`cm` para `talla`) |
| ERR-010 | Unidad incompatible (pliegue) | pliegue en cm | `UNIT_INCOMPATIBLE` | Rechazado |
| ERR-011 | Unidad incompatible (laboratorio) | CT en mmol/L, HDL en mg/dL a `no_hdl` | `UNIT_INCOMPATIBLE` ⚠️ Pendiente profesional (#6): además el método está bloqueado | — |
| ERR-012 | Referencia cero | Δ% con referencia 0 | `ZERO_DENOMINATOR`, se muestra "—"; Δ absoluta sí se muestra | Vista devuelve NULL |
| ERR-013 | Cadera cero | cintura 80, cadera 0 | `ZERO_DENOMINATOR` | Rechazado por `CHECK` |
| ERR-014 | VCT cero | % energético con VCT 0 | `ZERO_DENOMINATOR` | `INSERT`/`UPDATE` rechazado por `CHECK (energy_kcal_day > 0)` en `consultations` |
| ERR-015 | Peso de referencia no elegido | g/kg sin peso explícito | `value = null`; no toma el último peso automáticamente | `*_g_per_kg` = NULL |
| ERR-015b | Peso de referencia cero | g/kg con peso de referencia 0 | `ZERO_DENOMINATOR` | Rechazado por `CHECK (reference_weight_kg > 0)` |
| ERR-016 | Método no aprobado (TS) | ejecutar `homa_ir_mgdl` (estado `pendiente`) | `METHOD_NOT_APPROVED` | — |
| ERR-017 | Método no aprobado (servidor) | RPC/trigger para insertar resultado calculado con método `pendiente`/`validacion`/`obsoleto` | — | Rechazado con `METHOD_NOT_APPROVED` |
| ERR-018 | Métodos bloqueados | `poortmans_mme`, `masa_adiposa_2`, `lee_2000_mm`, `multicompartimental`, `pediatria_imc_edad`, `indice_cintura_talla`, `no_hdl`, `isak_valor_final_auto`, `isak_etm` | `METHOD_NOT_APPROVED` en todos ⚠️ Pendiente profesional (#1–#6, #8) | Ídem |
| ERR-019 | Masa muscular Omron sin modelo compatible | F-OMRON-1, modelo no marcado | No se calcula; se muestra solo el % ⚠️ Pendiente profesional (#4) | NULL |
| ERR-020 | Edad fuera de validación | método de prueba `test_fixture_rango_edad` (aprobado solo en el entorno de test, restricción 18–65 años, cálculo identidad no clínico) con paciente de 15 años | `AGE_OUT_OF_RANGE` | Rechazado |
| ERR-021 | Menor de edad e IMC | paciente de 15 años | IMC se calcula; **no** hay clasificación adulta | — |
| ERR-022 | Puntos porcentuales | grasa 30 % → 27 % | `delta_pp` = −3 pp; la UI **no** muestra −10 % | — |
| ERR-023 | Δ entre métodos distintos | masa grasa Omron vs masa grasa antropométrica externa | `INCOMPATIBLE_SERIES` | — |
| ERR-024 | Grasa % fuera de rango | grasa 120 % | Error de validación (0–100) | `CHECK` |
| ERR-025 | Nivel visceral | nivel 9 | No se convierte a kg ni %; se guarda tal cual | — |
| ERR-026 | Valor de laboratorio con operador | insulina "< 2" para HOMA | No se calcula (*propuesta*) ⚠️ Pendiente profesional (#6) | — |
| ERR-027 | Nueva versión no recalcula histórico | `imc` v1 → registrar `v2` de prueba | Resultados viejos siguen con `v1` y su valor original | Ídem |

Validación de entrada (`packages/validation`, Zod) replica ERR-001 a ERR-010 y ERR-024 a nivel formulario, pero **la prueba que cuenta es la de servidor** (pgTAP).

---

## 5. Visualización y comparativas (`VIS-`, Vitest + verificación E2E)

| ID | Regla (PDF) | Caso | Esperado |
|---|---|---|---|
| VIS-001 | §17 "No conectar faltantes" | Pesos: 85, —, 80 | La serie tiene un hueco, no une 85 con 80 como si hubiera medición intermedia |
| VIS-002 | §06 "faltantes como guion, no cero" | Tabla con cintura faltante | Celda "—" |
| VIS-003 | §06 "No mezclar Omron con ecuaciones antropométricas" | Masa grasa Omron + externa | Dos series separadas, con método en la leyenda |
| VIS-004 | §09 "No unir métodos diferentes" | Misma magnitud, versiones v1 y v2 | Series separadas |
| VIS-005 | §06 "último peso puede no coincidir con la última cintura" | Peso 10/11, cintura 01/11 | Cada tarjeta muestra su propia fecha |
| VIS-006 | §03 "No promediar peso o IMC de pacientes diferentes" | Dashboard con 3 pacientes | No existe ningún promedio de peso/IMC |
| VIS-007 | §09 barras agrupadas | 5 evaluaciones | Barras de 8 pliegues muestran hasta 4 evaluaciones |
| VIS-008 | §09 barras apiladas | Composición sin modelo completo | No se ofrecen barras apiladas |
| VIS-009 | §17 tooltip exacto | Hover IMC caso base | Tooltip "24,7 kg/m²", fecha DD/MM/AAAA, método |
| VIS-010 | §17 tabla alternativa | Cualquier gráfico | Existe tabla accesible equivalente |
| VIS-011 | §06 sin juicio automático | Objetivo 75 kg, actual 80 | Sin "éxito/fracaso", sin fecha estimada de logro |
| VIS-012 | §17 sin suavizado | Serie de peso con 4 puntos | Líneas rectas entre puntos reales (sin curvas `monotone`/`basis` ni promedios móviles) |
| VIS-013 | §17 leyenda y selección de series | Gráfico con peso, IMC y cintura | Leyenda con nombre, unidad y método de cada serie; se pueden ocultar/mostrar series sin perder la escala de las demás |
| VIS-014 | §17 rango temporal | Filtro "últimos 6 meses" y rango DD/MM/AAAA | Gráfico y tabla muestran solo puntos del rango; tarjetas de Δ aclaran la referencia usada |
| VIS-015 | §17 exportar a PDF | Exportar el gráfico/tabla de Evolución | El PDF reproduce los mismos valores, unidades, fechas y faltantes "—" que la pantalla; sin datos sensibles no seleccionados |

---

## 6. Acceso y RLS (`RLS-`, pgTAP)

Seed sintético para estos tests:

| Actor | Organización | Rol | Asignación |
|---|---|---|---|
| `owner-a@example.test` | Org Prueba A | `admin` | — |
| `nutri-a1@example.test` | Org Prueba A | `nutricionista` | asignada a Paciente Sintético A-01 |
| `nutri-a2@example.test` | Org Prueba A | `nutricionista` | asignada a Paciente Sintético A-02 (no a A-01) |
| `administrativo-a@example.test` | Org Prueba A | `administrativo` | — |
| `nutri-b1@example.test` | Org Prueba B | `nutricionista` | asignada a Paciente Sintético B-01 |
| `anon` | — | sin sesión | — |

Las reglas exactas por rol las define `docs/permisos.md` (T0.3). Los casos de abajo son los mínimos que pide el PDF (§16 Seguridad, §17 Pruebas integrales); cada tabla con datos de paciente debe tener su test.

| ID | Caso | Esperado |
|---|---|---|
| RLS-001 | `nutri-b1` hace `select` de pacientes/consultas/mediciones de Org A | 0 filas |
| RLS-002 | `nutri-b1` `insert`/`update` con `organization_id` = Org A | Rechazado |
| RLS-003 | `nutri-b1` adivina el UUID de A-01 y lo consulta directo | 0 filas (no error que revele existencia) |
| RLS-004 | `nutri-a2` (misma org, no asignada) lee consultas/mediciones/estudios de A-01 | 0 filas |
| RLS-005 | `nutri-a2` escribe una consulta para A-01 | Rechazado |
| RLS-006 | `nutri-a1` (asignada) lee y escribe A-01 | Permitido |
| RLS-007 | `owner-a` ve pacientes de Org A | Permitido (según `permisos.md`) |
| RLS-008 | `administrativo-a` (administrativo) lee tablas clínicas (`clinical_histories`, `consultations`, `body_measurements`, `bioimpedance_assessments`, `anthropometry_*`, `laboratory_*`, `medications`, …) | 0 filas / denegado (PDF: *"administrativo sin acceso clínico por defecto"*) |
| RLS-009 | `administrativo-a` gestiona turnos y datos administrativos | Permitido según `permisos.md` |
| RLS-010 | `anon` sobre **todas** las tablas del esquema público | `select` 0 filas o permiso denegado; `insert`/`update`/`delete` denegados |
| RLS-011 | Toda tabla del esquema público tiene RLS habilitado | Test que recorre `pg_tables` y falla si alguna tiene `rowsecurity = false` |
| RLS-012 | Ninguna policy usa `using (true)` para `anon`/`authenticated` en tablas con datos de paciente | Test sobre `pg_policies` |
| RLS-013 | Relación incompatible: consulta con `patient_id` de Org A y `organization_id` de Org B | Rechazado (constraint/trigger) |
| RLS-014 | Datos clínicos sin paciente válido | Rechazado (FK `NOT NULL`) — PDF §02 |
| RLS-015 | Aprobar un método en `calculation_methods` como `nutri-a1` | Rechazado (solo propietario/admin) |
| RLS-016 | Aprobar un método como `owner-a` | Permitido; queda fecha y aprobador |
| RLS-017 | Borrado físico de paciente/consulta por cualquier rol de la app | Denegado; solo archivar (`archived_at`) |
| RLS-018 | Usuario removido de `organization_members` | Pierde acceso inmediato a Org A |
| RLS-019 | Recursos generales (planes base, menús, recetas, biblioteca) de Org A vistos por `nutri-b1` | 0 filas |
| RLS-020 | Las RPCs de transición (`finalizar_consulta`, `finalizar_antropometria`, `aprobar_metodo`, `cambiar_estado_metodo`, `cambiar_estado_plan`, `marcar_plan_entregado`, `corregir_registro`) son `SECURITY DEFINER` con `search_path = ''` y chequeo explícito de `can_access_patient`/`has_org_role` (`permisos.md` §3.1) | `nutri-b1` (otra org) o `nutri-a2` (sin asignación) llamando cualquiera de ellas sobre A-01 → rechazado sin cambios; `nutri-a1` llamando `aprobar_metodo` → rechazado (solo admin). Test sobre `pg_proc`: `prosecdef = true` y `proconfig` contiene `search_path=` |
| RLS-021 | `PATCH` directo de `consultations.status = 'finalizada'` (sin RPC) por `nutri-a1` sobre su paciente | Rechazado (`permission denied`: `authenticated` no tiene `UPDATE` sobre `status`); el estado sigue `borrador` |
| RLS-022 | `PATCH` directo de `anthropometry_assessments.status = 'finalizada'` | Rechazado |
| RLS-023 | `PATCH` directo de `calculation_methods.status = 'aprobado'` por `owner-a` (admin) | Rechazado: solo vía `aprobar_metodo` |
| RLS-024 | `PATCH` directo de `nutrition_plan_versions.status = 'entregado'` | Rechazado: solo vía `marcar_plan_entregado` |
| RLS-025 | `INSERT` con `status = 'finalizada'` / `'aprobado'` / `'entregado'` | La fila queda en el estado inicial (`borrador` / `pendiente`), columnas de cierre en NULL |
| RLS-026 | `UPDATE` directo de una consulta/evaluación finalizada o de sus mediciones/Omron/resultados | Rechazado; solo `corregir_registro` con motivo ≥ 10 caracteres |
| RLS-027 | Ninguna función de `public` llama a `set_config` con valores del cliente | Test que inspecciona `pg_proc` de `public` |
| RLS-028 | Transición inválida: `finalizada → borrador` (consulta/evaluación), `entregado → aprobado` (plan), `obsoleto → aprobado` (método) | Rechazada por `private.enforce_state_transition()`, incluso dentro de una RPC (test que fija `app.via_rpc` en una transacción de prueba) |
| RLS-029 | Defensa en profundidad: con privilegio de columna otorgado temporalmente en el test, `UPDATE` de `status` sin la marca `app.via_rpc` | Rechazado por `private.enforce_state_transition()` |
| RLS-030 | `UPDATE` directo de una versión de plan `entregado` o de un método `aprobado` (cualquier columna de contenido) | Rechazado; solo se permite archivar (`archived_at`) |

---

## 7. Storage privado (`STO-`)

| ID | Caso | Esperado |
|---|---|---|
| STO-001 | Bucket de documentos de paciente | `public = false` |
| STO-002 | `anon` pide el objeto por URL pública | 400/403 |
| STO-003 | `nutri-a1` genera URL firmada de un documento de A-01 | Funciona; expiración breve (propuesta 60 s, máx. 5 min según `permisos.md` §5; pregunta abierta) |
| STO-004 | URL firmada usada después de expirar | Denegado |
| STO-005 | `nutri-b1` intenta firmar/listar objetos de Org A | Denegado |
| STO-006 | `nutri-a2` (no asignada) intenta firmar un documento de A-01 | Denegado |
| STO-007 | `administrativo-a` intenta descargar un estudio de laboratorio | Denegado (sin acceso clínico) |
| STO-008 | Rutas de objetos | Solo contienen IDs (UUID), nunca nombre, DNI ni datos del paciente |
| STO-009 | Sobrescribir un PDF entregado | Denegado; la corrección crea versión nueva (PDF §13, §15) |
| STO-010 | Subir archivo de tipo/tamaño no permitido | Rechazado (PDF §15 *"Validar tamaño y tipo de archivo"*) |

---

## 8. Auditoría (`AUD-`)

| ID | Caso | Esperado |
|---|---|---|
| AUD-001 | Corregir una consulta finalizada | Fila en `audit_logs` con actor, fecha, entidad, acción y cambio |
| AUD-002 | Aprobar un método de cálculo | Registrado |
| AUD-003 | Marcar plan como entregado / registrar versión de PDF | Registrado |
| AUD-004 | Archivar y restaurar paciente | Registrado |
| AUD-005 | `nutri-a1` intenta `update`/`delete` sobre `audit_logs` | Denegado (solo inserción por trigger) |
| AUD-006 | `nutri-a1` lee `audit_logs` | Según `permisos.md` (PDF §15: *"Vista restringida"*) |
| AUD-007 | Acceso a datos sensibles (exportación de historia clínica) | Registrado (PDF §16: *"Auditar accesos y correcciones sensibles"*) |

---

## 9. Seguridad en cliente (`SEC-`)

| ID | Caso | Esperado |
|---|---|---|
| SEC-001 | Buscar la `service_role` key en el bundle de `apps/web/dist` | No aparece (falla el CI si aparece) |
| SEC-002 | Tras recorrer ficha, consulta y antropometría, inspeccionar `localStorage`, `sessionStorage` e IndexedDB | Sin datos clínicos (PDF §16: *"No guardar historias en localStorage"*) |
| SEC-003 | Consola del navegador durante los flujos E2E | Sin datos de pacientes (PDF §15: *"No mostrar datos clínicos en logs técnicos"*) |
| SEC-004 | URLs y query strings de la app | Sin datos personales (solo UUID) |
| SEC-005 | Ruta privada sin sesión | Redirige a login sin mostrar datos (PDF §03) |
| SEC-006 | Cerrar sesión | Se limpia la caché (TanStack Query) y no se puede volver con "atrás" a datos clínicos |

---

## 10. Pruebas integrales E2E (`E2E-`, Playwright)

PDF §17: *"Alta, consulta inicial visible en evolución/carnet, segundo control, Omron, antropometría, comparación, edición auditada, laboratorio, PDF privado, plan versionado, turno superpuesto, archivado, restauración. Probar explícitamente acceso cruzado denegado entre organizaciones y pacientes no autorizados."*

| ID | Flujo | Pasos (resumen) | Esperado |
|---|---|---|---|
| E2E-001 | Login | `nutri-a1` ingresa | Ve inicio; sin registro público |
| E2E-002 | Alta | Crear "Paciente Sintético 99" con nacimiento 12/12/2008 | Se crea con UUID; edad calculada; aviso de posible duplicado si existe otro igual, sin fusionar |
| E2E-003 | Consulta inicial | Cargar caso base (80 kg, 180 cm, cintura 80, cadera 100) y finalizar | IMC "24,7", ICC "0,80" |
| E2E-004 | Visible en Evolución y Carnet | Abrir ambas vistas | La primera consulta aparece **sin duplicar registros** (un solo registro en BD) |
| E2E-005 | Segundo control | Consulta previa con 85 kg; nueva con 80 kg | Δ "−5,0 kg" y "−5,88 %" vs anterior; días entre controles correctos |
| E2E-006 | Omron | Cargar F-OMRON-1 | Masa grasa "20,00 kg", libre "60,00 kg", "Estimación Omron"; visceral "9" sin conversión; masa muscular solo si modelo compatible ⚠️ Pendiente profesional (#4) |
| E2E-007 | Antropometría | Cargar caso base de pliegues | Σ6 "90,0", Σ8 "113,0"; sin bíceps → Σ8 "—" |
| E2E-008 | Comparación | 5 evaluaciones | Muestra 4 + scroll horizontal; Δ vs inicial/anterior/elegida |
| E2E-009 | Edición auditada | Corregir peso de una consulta finalizada | Valor nuevo visible; existe registro en auditoría |
| E2E-010 | Laboratorio | Cargar estudio con glucemia y un resultado cualitativo | Tabla por analito; el cualitativo no se grafica como número; HOMA-IR no se calcula ⚠️ Pendiente profesional (#6) |
| E2E-011 | PDF privado | Generar carnet A4 y abrirlo | Se descarga vía URL firmada; sin antecedentes sensibles, medicación ni diagnóstico por defecto (PDF §07) |
| E2E-012 | Plan versionado | Crear plan, aprobar, marcar entregado, corregir | El PDF entregado no se sobrescribe; aparece versión nueva; estado "reemplazado" en la anterior |
| E2E-013 | Turno superpuesto | Crear dos turnos que se pisan para la misma profesional | Se detecta la superposición. Propuesta: la base la rechaza (restricción de exclusión, `erd.md`); si bloquea o solo avisa es pregunta abierta en `plan/pendientes-profesional.md` |
| E2E-014 | Archivado | Archivar paciente | Desaparece del listado activo; su historia sigue existiendo |
| E2E-015 | Restauración | Restaurar el paciente archivado | Vuelve con su historia intacta |
| E2E-016 | Cambio de paciente | Con formulario a medio llenar, cambiar de paciente | Aviso de cambios sin guardar; al cambiar, formularios y caché clínica limpios (PDF §02) |
| E2E-017 | Acceso cruzado entre organizaciones | `nutri-b1` navega a `/pacientes/<uuid A-01>/ficha` | Sin datos; mensaje genérico "no encontrado" |
| E2E-018 | Paciente no asignado | `nutri-a2` navega a la ficha de A-01 | Sin datos |
| E2E-019 | Administrativo | `administrativo-a` entra a ficha/consultas/antropometría de A-01 | Sin datos clínicos; sí ve agenda/datos administrativos |
| E2E-020 | Formato | Todas las vistas del flujo | Fechas DD/MM/AAAA, coma decimal, zona America/Argentina/Buenos_Aires |
| E2E-021 | Método bloqueado en UI | Ir a composición avanzada | Lee/Poortmans/masa adiposa 2 aparecen como "pendiente de aprobación", sin botón de calcular; se permite cargar resultado externo |

**Restauración de respaldo** (base + Storage, PDF §15/§16): no es un test automatizado de la app; se verifica como procedimiento operativo en Fase 9 (restaurar un backup del entorno local con datos sintéticos y comprobar que E2E-003 a E2E-012 siguen pasando).

---

## 11. Criterio de aceptación del plan

- Todos los `CALC-`, `ERR-`, `DB-`, `RLS-`, `STO-`, `AUD-`, `SEC-` en verde en CI antes de cada merge que toque el área.
- Cada migración nueva trae su `RLS-` de acceso cruzado denegado.
- Casos marcados ⚠️ Pendiente profesional se escriben como "debe estar bloqueado" hasta que se apruebe el método; al aprobarse, se agrega el caso de cálculo con la fuente original (ej. Poortmans debe reproducir 21,82 kg).
