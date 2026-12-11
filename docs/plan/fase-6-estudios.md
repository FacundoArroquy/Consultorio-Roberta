# Fase 6 — Estudios de laboratorio

## T6.1 — Modelo y catálogo de analitos
- `laboratory_studies` (fecha extracción e informe, laboratorio, tipo, profesional, archivo original, observaciones).
- `laboratory_analytes` (catálogo ampliable): glucemia, insulina, HbA1c, colesterol total, HDL, LDL, TG, AST, ALT, GGT, FAL, bilirrubinas, albúmina, creatinina, urea, filtrado informado, ácido úrico, Na, K, hemograma (Hb, Hto, GR, GB, plaquetas, VCM, HCM, CHCM), hierro, ferritina, transferrina, saturación, capacidad de fijación, TSH, T4L, T3L, anticuerpos tiroideos, vit D, B12, folato, Ca, Mg, P, Zn, PCR, VSG, anti-tTG IgA/IgG, antiendomisio IgA/IgG, IgA total, péptidos de gliadina deamidada. Permite analitos personalizados.
- `laboratory_results`: analito, valor numérico o cualitativo, operador `<`/`>`, unidad, límites y texto de referencia, método analítico, observaciones.

## T6.2 — Carga de estudio
- Formulario con filas de resultados + adjunto PDF/imagen (Storage privado).

## T6.3 — Vista por analito
- Tabla analito × fechas; gráfico individual con unidad, rango de referencia comparable, laboratorio. No mezclar unidades; cualitativos no se grafican como números. Exportación.

## T6.4 — Derivados opcionales (bloqueados hasta aprobación · ⚠️ Pendiente profesional (#6))
- No HDL = CT − HDL (misma unidad); HOMA-IR (`homa_ir_mgdl`: mg/dL × µUI/mL / 405; `homa_ir_mmol`: mmol/L × insulina / 22,5, unidad de insulina a confirmar), solo basales compatibles. Registrados como métodos en `calculation_methods` con estado `pendiente`.
