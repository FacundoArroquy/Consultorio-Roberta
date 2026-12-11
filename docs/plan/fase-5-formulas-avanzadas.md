# Fase 5 — Fórmulas avanzadas (bloqueadas hasta validación)

Esta fase **no habilita cálculos** hasta que Roberta entregue el material y se reproduzcan resultados conocidos.

## T5.1 — Registro de métodos (`calculation_methods`)
- id, nombre, autor, publicación, año, versión, variables, unidades, coeficientes, restricciones, población, precisión, estado (`pendiente|validacion|aprobado|obsoleto`), fecha y profesional aprobador.
- Solo `aprobado` es ejecutable (chequeo en TS y en RPC). Cada resultado guarda método + versión.
- UI en `/configuracion` con aprobación restringida a propietario/admin.
- **Esto sí se hace apenas termina la Fase 4.**

## T5.2 — Poortmans (bloqueada · ⚠️ Pendiente profesional (#1))
- Recuperar publicación, variante y coeficientes; reproducir el caso histórico (21,82 kg en adolescente) + casos independientes. Recién ahí implementar y aprobar.

## T5.3 — Masa adiposa 2 (bloqueada · ⚠️ Pendiente profesional (#1))
- Recuperar fórmula exacta del Excel original. Mientras tanto: carga externa (T4.4).

## T5.4 — Lee et al. 2000 (bloqueada, referencia no aprobada · ⚠️ Pendiente profesional (#2))
- Confirmar variante, población y codificación de S y R antes de implementar. Usa perímetros corregidos.

## T5.5 — Modelo multicompartimental (bloqueada · ⚠️ Pendiente profesional (#8))
- Estructura para adiposa, muscular, ósea, residual, piel. No sumar métodos incompatibles.

## T5.6 — Pediatría (bloqueada · ⚠️ Pendiente profesional (#5))
- Edad exacta; curvas IMC/edad, percentiles o z-scores solo tras aprobar referencia y algoritmo. Sin objetivos automáticos en adolescentes; sin clasificación adulta a menores (esto último sí aplica desde Fase 3).
