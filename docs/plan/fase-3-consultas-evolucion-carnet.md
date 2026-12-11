# Fase 3 — Consultas, Omron, objetivos, evolución y carnet

## T3.1 — Paquete `clinical-calculations` (fórmulas básicas)
- Funciones puras versionadas, una por id de `docs/formulas.md`: `imc`, `icc`, `delta_abs`, `delta_pct`, `delta_pp`, `distancia_objetivo`, `omron_masa_grasa_kg`, `omron_masa_libre_grasa_kg`, `omron_masa_muscular_kg` (solo si el modelo lo permite; ⚠️ Pendiente profesional (#4)), `macro_g_kg`, `energia_nutriente_kcal`, `pct_energetico`, `edad_en_fecha`, `dias_entre_controles`.
- Devuelven `null` con datos faltantes/inválidos (talla 0, negativos, referencia 0). Nunca completan con cero.
- **Acepta:** Vitest con el caso sintético y todos los casos de error del PDF §17.

## T3.2 — Consultas (modelo y formulario)
- `consultations`: fecha/hora, tipo, profesional, motivo, evolución clínica, síntomas, adherencia, dificultades, cambios, indicaciones, próximo control, observaciones, estado `borrador|finalizada`.
- `body_measurements`: peso, talla (anterior sugerida y editable), cintura, cadera opcional, PA, FC. No copiar peso/cintura previos como nuevos.
- Derivados en Postgres (triggers / vista) espejo del paquete TS: IMC, ICC, edad a la fecha.
- **Acepta:** test que compara resultado SQL vs TS con los mismos casos.

## T3.3 — Bioimpedancia Omron
- `bioimpedance_assessments`: modelo (⚠️ Pendiente profesional (#4)), fecha, peso asociado, grasa %, músculo esquelético %, nivel visceral (sin convertir), condiciones, observaciones.
- Derivados: masa grasa kg, masa libre de grasa kg, etiquetados como "estimación Omron".

## T3.4 — Requerimientos
- VCT, proteínas, hidratos, grasas, fibra, hidratación (INGRESO; vienen del Excel Garavaglia externo).
- SISTEMA: g/kg y % energético cuando hay datos compatibles; mostrar discrepancias, no recalcular prescripción.

## T3.5 — Finalizar, historial y corrección auditada
- RPC `finalizar_consulta`; RPC `corregir_registro` que exige motivo y deja rastro en `audit_logs`.
- Historial de consultas del paciente, adjuntar documentos (usa Storage de T7.1 o un bucket mínimo aquí).
- Diferencias contra primera consulta y anterior.

## T3.6 — Objetivos clínicos
- `clinical_goals`: indicador, unidad, valor o rango, fecha definición, fecha objetivo, prioridad, contexto, estado, observaciones; también cualitativos.
- SISTEMA: valor inicial y último compatible, distancia al objetivo (sin juicio automático). Estado de cumplimiento lo confirma la profesional.

## T3.7 — Vista Evolución
- Filtros de rango y consulta de referencia (inicial/anterior/elegida).
- Tarjetas: inicial, último válido (con su fecha), Δ, Δ%, días entre controles, distancia al objetivo.
- Tabla por consulta con link al registro original; faltantes como "—".
- Gráficos Recharts (peso, IMC, cintura, grasa %, músculo %, visceral, masa grasa/libre) con objetivo diferenciado; no mezclar Omron con antropometría; tabla alternativa accesible.
- **Acepta:** la primera consulta aparece sola en Evolución y Carnet, sin duplicar registros.

## T3.8 — Carnet PDF
- Elegir fechas, columnas y notas breves. Tabla fecha/peso/IMC/cintura/grasa %/músculo %/visceral/notas con unidades y método.
- Sin antecedentes, medicación ni diagnóstico por defecto.
- PDF A4 con marca → Storage privado + versión registrada (snapshot inmutable).
