# Consultorio-Roberta

Sistema de gestión para el consultorio de nutrición de Roberta: registro de pacientes y consultas, generación de resumen de historial, landing pública de servicios y login. Ver reglas globales y de mock/Supabase en el CLAUDE.md del directorio padre.

## Flujo de trabajo (modo rápido)

Es un sistema personal de un solo usuario: se prioriza que las tasks salgan rápido, no la burocracia.

- Implementa el agente `coding` (o el asistente directamente). El agente `qa` es **opcional**: solo una pasada corta en el navegador cuando hay pantalla nueva, sin iteraciones largas. El agente `ceo` ya no es obligatorio.
- Una task = una rama `feature/…` y un PR contra `main`. Si la task anterior no está mergeada, se apila sobre su rama.
- Ningún agente hace merge ni push directo a `main` (branch protection real en GitHub: requiere PR). El merge lo da el dueño a mano.
- Verificación: solo `pnpm typecheck && pnpm lint && pnpm test`, más `pnpm db:test` si hubo migración. No se corre `pnpm test:e2e` completo ni se exigen checks de CI, axe, capturas ni revisión en varios tamaños, salvo que el dueño lo pida.
- Se mantiene lo que protege los datos de pacientes: RLS en toda tabla nueva y sin datos reales.
- No agregar extras fuera del alcance de la task (refactors, lazy-loading, docs, notas de README, tests E2E nuevos).

## Stack y arquitectura

- Front: Vite + React + TypeScript estricto + Tailwind, en monorepo pnpm (`apps/web`, `packages/*`). El prototipo HTML se conserva en `legacy/` como referencia. Los comandos de desarrollo y verificación están en `README.md`.
- Backend: Supabase (Postgres + Auth + Storage privado + RLS). Sin API propia: la autorización y la lógica de negocio viven en RLS, RPC y triggers de Postgres.
- Desarrollo local con Docker: `pnpm run up` inicia solo Supabase (Docker) y la app se corre con `pnpm dev`. Supabase en la nube y Vercel se conectan recién en Fase 9.

Documentación de diseño (Fase 0), en `docs/`:
- `docs/inventario-prototipo.md`: campos del prototipo actual, su origen (localStorage / Supabase) y su destino en el modelo nuevo; riesgo actual.
- `docs/erd.md`: diagrama entidad-relación, convenciones, relaciones e índices.
- `docs/diccionario-datos.md`: tablas y columnas (tipo, unidad, obligatorio, INGRESO/SISTEMA).
- `docs/permisos.md`: roles, matriz de permisos, RLS, helpers SQL, Storage y auditoría.
- `docs/formulas.md`: catálogo de fórmulas (id, versión, variables, estado, casos de prueba).
- `docs/plan-pruebas.md`: casos de cálculo, error, RLS, Storage, auditoría y E2E.
- `docs/pantallas.md`: rutas, campos, cálculos, acciones y estados vacíos por pantalla.
- `docs/diseno.md`: sistema de diseño NutriFree (tokens, tipografía, componentes, accesibilidad).
- `docs/plan/`: plan por fases (`README.md` + `fase-0` a `fase-9`) y `pendientes-profesional.md` (pendientes y preguntas abiertas).
