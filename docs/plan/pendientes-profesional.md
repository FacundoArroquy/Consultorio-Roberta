# Pendientes que debe resolver Roberta

| # | Pendiente | Bloquea |
|---|---|---|
| 1 | Excel original con Poortmans y masa adiposa 2 | T5.2, T5.3 |
| 2 | Si se quiere Lee: variante y población | T5.4 |
| 3 | Proforma ISAK completa + tolerancias | Cierre T4.2 |
| 4 | Modelo exacto del equipo Omron | T3.3 (masa muscular) |
| 5 | Referencias pediátricas | T5.6 |
| 6 | Aprobar HOMA-IR, no HDL, cintura/talla y campos opcionales | T6.4, T3.2 |
| 7 | Archivos originales de logo y tipografía Glacial Indifference | T1.5 |
| 8 | Modelo multicompartimental: fuente, modelo exacto (masa adiposa, muscular, ósea, residual, piel), coeficientes y población | T5.5 (fórmula `multicompartimental` en `docs/formulas.md` §5.7) |

## Decisiones abiertas (validar antes de ampliar alcance)
- ¿Se mantiene la landing pública actual? Propuesta: página estática aparte (`apps/landing` o sitio separado), fuera de la app privada.
- Roles futuros (¿habrá administrativa?).
- Catálogo ampliado de laboratorio, objetivos y escalado de recetas.

## Preguntas abiertas de Fase 0

Ambigüedades del PDF (`Prompt_maestro_Consultorio_NutriFree.pdf` v1.0) y valores que los docs de Fase 0 **proponen** pero no están fijados. Cada una tiene una propuesta para no frenar el diseño; hay que confirmarlas antes de la task indicada. "Responde" = quién decide.

### Cálculos y fórmulas

| # | Pregunta | Propuesta actual | Dónde impacta | Responde |
|---|---|---|---|---|
| P1 | El caso de prueba del PDF (§17) da seis pliegues (10, 12, 14, 16, 18, 20 mm) sin decir a qué sitio corresponde cada uno. | Se asignan en el orden de la fórmula de Σ6 (§10): tríceps, subescapular, supraespinal, abdominal, muslo anterior, pantorrilla medial. No cambia Σ6 = 90, pero sí cualquier prueba por sitio. | `plan-pruebas.md` §2.1, T4.3 | Roberta |
| P2 | Decimales para mostrar no fijados por el PDF: Σ6/Σ8, Δ, Δ%, g/kg, % energético, grasa/músculo %. Tampoco el modo de redondeo. | Σ 1 decimal; Δ con los decimales del indicador; Δ% 2; g/kg 2; % energético 1; grasa/músculo % 1. Redondeo "mitad alejándose de cero". | `formulas.md` §1, T1.6, T3.1 | Roberta |
| P3 | Distancia al objetivo cuando el objetivo es un **rango** (mín–máx): el PDF solo da la fórmula para un valor. | No se calcula para rangos hasta definir la regla (ej. 0 dentro del rango, distancia al borde más cercano fuera). | `formulas.md` §4.6, `v_goal_progress`, T3.6 | Roberta |
| P4 | HOMA-IR con glucemia en mmol/L: el PDF no indica la unidad de la insulina. | Se asume µUI/mL solo como hipótesis; la fórmula sigue bloqueada (#6). | `formulas.md` §5.3, T6.4 | Roberta |
| P5 | Regla de edad: `formulas.md` propone años cumplidos (`edad_en_fecha`), pero `diccionario-datos.md` guarda `age_years_at_*` como años **decimales** ("edad exacta"). El PDF pide "edad exacta" sin definirla. | Años cumplidos para mostrar; definir si la columna guardada es entera o decimal (y con qué fórmula: días/365,25, meses, etc.) antes de T3.2. La edad exacta pediátrica sigue bloqueada (#5). | `formulas.md` §4.16, `diccionario-datos.md` (`consultations`, `body_measurements`, `anthropometry_assessments`) | Roberta + dueño |
| P6 | Resultados de laboratorio informados con `<` o `>` (ej. "< 2"): el PDF no dice cómo tratarlos en derivados ni en gráficos. | Se guardan con `comparator`; no entran en derivados (no HDL, HOMA-IR) y en gráficos se muestran marcados, sin tratarlos como valor exacto. | `diccionario-datos.md` (`laboratory_results`), `plan-pruebas.md` ERR-026, T6.3 | Roberta |

### Operación y seguridad

| # | Pregunta | Propuesta actual | Dónde impacta | Responde |
|---|---|---|---|---|
| P7 | Turnos superpuestos para la misma profesional: ¿se bloquean o solo se avisa? El PDF pide probar "turno superpuesto" sin decir el resultado esperado. | Bloquear con restricción de exclusión en Postgres (`erd.md`). | `pantallas.md` `/calendario`, `plan-pruebas.md` E2E-013, T8.1 | Roberta |
| P8 | Estados de objetivos clínicos. | `activo`, `cumplido`, `no_cumplido`, `reemplazado`; siempre los elige la profesional. | `diccionario-datos.md` (`clinical_goals.status`), `pantallas.md` Evolución, T3.6 | Roberta |
| P9 | Límite de archivos. | 10 MB por archivo; PDF, JPG, PNG. | `permisos.md` §5, `pantallas.md` Estudios/Documentos, T7.1 | Dueño + Roberta |
| P10 | Duración de URLs firmadas de Storage. | 60 s para vista previa/descarga, máximo 5 min. | `permisos.md` §5, `plan-pruebas.md` STO-003, T7.1 | Dueño |
| P11 | Tonos auxiliares de color no definidos por el PDF: texto secundario `#5C6660`, borde de inputs `#4D7A70`, divisor `#D9D2BC`, error `#B42318`, éxito `#1E6B4F`, advertencia `#A15C00`, fondo de valor calculado `#E7F0ED`; y lima como ítem activo del sidebar. | Los de `diseno.md` §1 (cumplen contraste AA). | `diseno.md`, T1.5 | Roberta |
| P12 | Tablas viejas `patients` y `consultations` tienen el mismo nombre que las nuevas. | En T1.3 renombrarlas a `legacy_patients`, `legacy_consultations`, `legacy_evolution_rows`, `legacy_events`, sin acceso para `anon`/`authenticated`; exportarlas en T9.1 y borrarlas en T9.4. Alternativa: crear un proyecto Supabase nuevo y dejar el viejo solo para exportar. | `erd.md` §12, `permisos.md` §0, T1.3, T9.0 | Dueño |

### Migración del prototipo (detalle en `docs/inventario-prototipo.md`)

| # | Pregunta | Propuesta actual | Responde |
|---|---|---|---|
| P13 | Valores de `clinical_histories.sex` (el prototipo usa Femenino / Masculino / Otro). | `femenino`, `masculino`, `no corresponde`; "Otro" a definir. | Roberta |
| P14 | Destino del texto libre del prototipo: antecedentes, medicación/suplementos, laboratorios, actividad física, hambre/saciedad, requerimiento basal, "dato opcional". | Se copia literal con prefijo de origen a `clinical_histories.observations` / `consultations.*`; no se estructura automáticamente. | Roberta |
| P15 | Peso y talla "habituales" del formato viejo: ¿son una medición o un dato de anamnesis? | Anamnesis (observaciones), no medición. | Roberta |
| P16 | Omron sin modelo registrado en el prototipo (`device_model` es obligatorio). | Valor "no registrado (importado)" o no importar esos % hasta saber el modelo (#4). | Roberta |
| P17 | Estado de consultas y planes importados. | Consultas `finalizada`; versión de plan `aprobado` (no `entregado`, porque no hay PDF). | Roberta |
| P18 | Eventos de calendario sin paciente, y título/link del evento (no hay columnas). | Sin paciente → no se importan (o se piden); título y link → `appointments.notes`. | Roberta |
| P19 | Hora de las consultas importadas (el prototipo solo tiene fecha). | 12:00 hora de Argentina. | Dueño |
