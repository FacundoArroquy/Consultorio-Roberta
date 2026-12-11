# Fase 4 — Antropometría ISAK e informes

> Antes de cerrar el formulario: Roberta confirma el set exacto de la proforma ISAK vigente. ⚠️ Pendiente profesional (#3).

## T4.1 — Modelo de antropometría
- `anthropometry_assessments` (encabezado: paciente, fecha, nº evaluación, sujeto nº, medidor, anotador, deporte/posición, actividad A–E, menstruación si corresponde, equipamiento, calibración, observaciones).
- `anthropometry_measurements` (sitio, tipo pliegue/perímetro/diámetro/básica, medición 1, 2, 3, valor final, procedimiento).
- `anthropometry_results` (resultado, unidad, método, versión, origen interno/externo).
- Valores originales separados de derivados.

## T4.2 — Formulario proforma ISAK
- Básicas: peso, talla, talla sentada.
- 8 pliegues (mm): tríceps, subescapular, bíceps, cresta ilíaca, supraespinal, abdominal, muslo anterior, pantorrilla medial.
- Perímetros (cm): brazo relajado, brazo flexionado y contraído, cintura mínima, cadera máxima, pantorrilla máxima, muslo medio si aplica.
- Diámetros (cm): húmero y fémur biepicondilar (+ los que confirme la proforma).
- Repeticiones 1-2-3 y valor final elegido. Media/mediana y tolerancias automáticas **solo** tras validar protocolo (flag desactivado; ⚠️ Pendiente profesional (#3)).

## T4.3 — Cálculos básicos ISAK
- IMC, ICC, Σ6, Σ8 (null si falta un pliegue), perímetro corregido (solo cuando un método lo requiera).
- Tests con el caso sintético (Σ6 = 90, Σ8 = 113).

## T4.4 — Composición avanzada (carga externa)
- Cargar resultado externo: masa muscular esquelética, adiposa, grasa, libre de grasa, ósea, residual, piel; con unidad, método, versión, fuente, observación.
- Masa grasa ≠ masa adiposa (no se tratan como equivalentes).

## T4.5 — Tabla comparativa
- Filas: mediciones, IMC, ICC, Σ6, Σ8, composición + método. Columnas: evaluaciones fechadas (4 visibles + scroll horizontal).
- Δ y Δ% vs inicial / anterior / elegida; no unir métodos distintos en la misma serie.
- Editar desde el encabezado de la evaluación; formulario debajo de la tabla (como el prototipo ISAK v4).

## T4.6 — Gráficos de antropometría
- Líneas Σ6 y Σ8; barras agrupadas por los 8 pliegues (hasta 4 evaluaciones); perímetros seleccionables; peso/ICC; masas por método. Barras apiladas solo con modelo completo.

## T4.7 — Informe A4 antropométrico
- Encabezado configurable (Lic. Roberta Dagnino, M.P. 2313, ISAK 1, @nutrifree_), paciente, fecha, deporte, mediciones, sumatorias, resultados y métodos, comparación, objetivos, observaciones, firma. Sin somatotipo por defecto.
- Guardar PDF entregado; correcciones = nueva versión.
