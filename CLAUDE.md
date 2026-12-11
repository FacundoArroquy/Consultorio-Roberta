# Consultorio-Roberta

Sistema de gestión para el consultorio de nutrición de Roberta: registro de pacientes y consultas, generación de resumen de historial, landing pública de servicios y login. Ver reglas globales y de mock/Supabase en el CLAUDE.md del directorio padre.

## Flujo de trabajo con agentes (CEO / coding / QA)

- El agente `ceo` (`.claude/agents/ceo.md`) es quien planifica y coordina el trabajo técnico. Delega la implementación al agente `coding` y la validación al agente `qa`.
- Todo trabajo arranca desde la base actualizada de `main` (`git pull` antes de crear la rama de feature).
- Ningún agente hace merge ni push directo a `main`. La rama `main` tiene branch protection real en GitHub (requiere Pull Request) — no es solo una regla de comportamiento.
- El flujo siempre termina en un Pull Request contra `main`. El OK final y el merge los da manualmente el dueño del repo desde GitHub.

## Stack y arquitectura

- Front: Vite + React + TypeScript estricto + Tailwind, en monorepo pnpm (`apps/web`, `packages/*`). El prototipo HTML se conserva en `legacy/` como referencia. Los comandos de desarrollo y verificación están en `README.md`.
- Backend: Supabase (Postgres + Auth + Storage privado + RLS). Sin API propia: la autorización y la lógica de negocio viven en RLS, RPC y triggers de Postgres.
- Desarrollo local con Docker: `pnpm run up` inicia Supabase y Docker Compose. Supabase en la nube y Vercel se conectan recién en Fase 9.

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
