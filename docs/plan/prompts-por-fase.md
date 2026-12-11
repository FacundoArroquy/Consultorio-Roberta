# Prompts de arranque por fase

Para ejecutar el plan con cualquier LLM o herramienta de código. Antes de pegar uno: estar en `main` actualizado y que el agente pueda leer `AGENTS.md` (o `CLAUDE.md`) y `docs/`.

Cada prompt usa la plantilla de abajo; solo cambian la fase y los documentos. **Una task por vez**: pedirle la T1.1, revisar el PR, y recién entonces la T1.2.

## Plantilla

```
Trabajás en el repo Consultorio NutriFree. Leé AGENTS.md y docs/plan/README.md.

Task: <T#.#> de docs/plan/<archivo-de-fase>.md.
Documentos que aplican: <lista>.

1. Creá la rama feature/<nombre-descriptivo> desde main actualizado.
2. Antes de codear, escribime un plan corto (archivos que vas a tocar y cómo lo vas a verificar) y esperá mi OK.
3. Implementá solo esta task. Si algo contradice los documentos o depende de un pendiente de Roberta, frená y preguntame.
4. Corré las verificaciones de "hecho" de AGENTS.md y reportá lo que no pudiste verificar.
5. Commits chicos con git add explícito (nunca add . ni -A), push de la rama y abrí un PR contra main. No mergees.
```

## Fase → archivos y documentos

| Fase | Archivo | Documentos a pasar además |
|---|---|---|
| 1 Infra, Auth y RLS | `fase-1-infra-auth-rls.md` | `permisos.md`, `erd.md`, `diseno.md`, `inventario-prototipo.md` (para T1.3: tablas viejas) |
| 2 Pacientes y ficha | `fase-2-pacientes-ficha.md` | `diccionario-datos.md`, `pantallas.md`, `permisos.md` |
| 3 Consultas, evolución, carnet | `fase-3-consultas-evolucion-carnet.md` | `formulas.md`, `plan-pruebas.md`, `diccionario-datos.md`, `pantallas.md` |
| 4 Antropometría e informes | `fase-4-antropometria-informes.md` | `formulas.md`, `plan-pruebas.md`, `diccionario-datos.md`, `pantallas.md` |
| 5 Fórmulas avanzadas | `fase-5-formulas-avanzadas.md` | `formulas.md` — **solo T5.1 es implementable**; T5.2 a T5.6 siguen bloqueadas |
| 6 Estudios | `fase-6-estudios.md` | `diccionario-datos.md`, `pantallas.md`, `formulas.md` |
| 7 Planes y documentos | `fase-7-planes-documentos.md` | `permisos.md` (Storage y transiciones de estado), `pantallas.md` |
| 8 Calendario y recursos | `fase-8-calendario-bibliotecas.md` | `diccionario-datos.md`, `pantallas.md` |
| 9 Migración y producción | `fase-9-migracion-produccion.md` | `inventario-prototipo.md`, `permisos.md`, `plan-pruebas.md` |

## Orden recomendado de tasks

- **Fase 1:** T1.1 → T1.2 → T1.3 → T1.4 → T1.5 → T1.6 (T1.3 puede ir en paralelo a T1.1 si son agentes distintos y no tocan los mismos archivos).
- **Fases 2 a 4:** en orden numérico dentro de cada fase; en la Fase 3, T3.1 (paquete de cálculos) antes que T3.2.
- **Fases 6, 7 y 8:** independientes entre sí una vez terminada la Fase 3.
- **Fase 9:** al final; T9.0 requiere que el dueño decida si usa un proyecto Supabase nuevo (pregunta P12).

## Consejos

- Si el modelo tiene poco contexto, pasale solo el archivo de la fase y los documentos de la tabla, no todo `docs/`.
- Pedile siempre el plan corto antes del código: detecta malentendidos barato.
- Revisá en el PR que no haya datos reales, claves ni archivos de `.claude/`.
- Después de cada PR mergeado, volvé a `main` y actualizá antes de la siguiente task.
