# Plan maestro — Consultorio NutriFree

Fuente: `Prompt_maestro_Consultorio_NutriFree.pdf` v1.0 (09/12/2026).
Objetivo: reemplazar el prototipo HTML estático (`consultorio.html`, `ficha.html`, etc. + `assets/app.js`) por una aplicación privada, segura y por fases para la Lic. Roberta Dagnino.

## Decisiones de arquitectura

| Tema | Decisión | Motivo |
|---|---|---|
| Frontend | **Vite + React + TypeScript estricto + Tailwind** | App privada detrás de login: no necesita SSR ni SEO. Más simple y barato en Vercel (estático). |
| Monorepo | **pnpm workspaces** (+ Turborepo opcional) | Pedido del PDF; separa cálculos clínicos y tipos para testearlos aislados. |
| Entorno de desarrollo | **Todo local con Docker**: Supabase local (`supabase start` levanta Postgres, Auth, Storage y Studio en contenedores) + `docker compose` para la app web | Se desarrolla y prueba sin tocar la nube; las mismas migraciones se suben después. |
| Base de datos | **Supabase** (Postgres + Auth + Storage privado), plan gratuito — **se conecta al proyecto en la nube recién en Fase 9** | Ya existe el proyecto; RLS cubre la autorización. |
| API propia | **NO.** Cliente Supabase + RLS + funciones Postgres (RPC) | Ver abajo. |
| Deploy | **Vercel**, root `apps/web`, SPA con rewrite a `index.html` — se configura en Fase 9 junto con Supabase en la nube | Previews por PR gratis. |
| Datos/cache | TanStack Query | Invalidación al cambiar de paciente. |
| Formularios | React Hook Form + Zod (`packages/validation`) | Mismo esquema en front y en tests. |
| Gráficos | Recharts | |
| PDF | `@react-pdf/renderer` en el cliente → subida a Storage privado + registro de versión vía RPC | Sin servidor extra. |
| Tests | Vitest (cálculos, validación), pgTAP (`supabase/tests`, RLS), Playwright (E2E) | |

### ¿Por qué sin API?
Una API (Express/FastAPI/route handlers) agregaría un servidor que mantener, otro lugar donde filtrar datos y otra superficie de ataque. Lo que el PDF pide "del lado servidor" se resuelve dentro de Postgres:
- **Autorización** → RLS por organización / rol / asignación de paciente.
- **Valores derivados confiables** (IMC, ICC, Σ6, Σ8, masa grasa Omron) → triggers en Postgres (que además guardan método y versión en `calc_snapshot`). El mismo cálculo vive en `packages/clinical-calculations` (TS) para la UI, y ambos se prueban contra los **mismos casos sintéticos**.
- **Operaciones sensibles** (finalizar consulta, corrección auditada, aprobar método, marcar plan entregado, registrar versión de PDF) → funciones llamadas por `supabase.rpc()`. Las que cambian estado son `SECURITY DEFINER` acotadas, con privilegios por columna y trigger de máquina de estados (ver `docs/permisos.md` §3.1 y §7); el resto, `SECURITY INVOKER`.
- **Auditoría** → triggers que escriben en `audit_logs`.

Edge Functions solo si aparece algo que Postgres no puede hacer (ej. invitar usuarios con service role). La `service_role` nunca va al frontend.

## Estructura objetivo

```
apps/web/                      # Vite + React (la app)
packages/ui/                   # componentes con marca NutriFree
packages/clinical-calculations/# funciones puras y versionadas + tests
packages/types/                # tipos generados de Supabase + dominio
packages/validation/           # esquemas Zod
packages/config/               # tsconfig, eslint, tailwind preset
supabase/migrations/  supabase/tests/  supabase/functions/
docs/                          # arquitectura, ERD, matrices, este plan
legacy/                        # prototipo HTML actual (solo referencia, hasta Fase 9)
```

## Fases

| Fase | Archivo | Resultado |
|---|---|---|
| 0 | [fase-0-arquitectura.md](fase-0-arquitectura.md) | Documentos de arquitectura, ERD, matrices — **antes de codear** |
| 1 | [fase-1-infra-auth-rls.md](fase-1-infra-auth-rls.md) | Monorepo, Supabase seguro, login, layout, deploy Vercel |
| 2 | [fase-2-pacientes-ficha.md](fase-2-pacientes-ficha.md) | Pacientes, ficha clínica y anamnesis |
| 3 | [fase-3-consultas-evolucion-carnet.md](fase-3-consultas-evolucion-carnet.md) | Consultas, Omron, objetivos, evolución, carnet |
| 4 | [fase-4-antropometria-informes.md](fase-4-antropometria-informes.md) | Proforma ISAK, comparativa, gráficos, informe A4 |
| 5 | [fase-5-formulas-avanzadas.md](fase-5-formulas-avanzadas.md) | Registro de métodos; fórmulas bloqueadas hasta aprobación |
| 6 | [fase-6-estudios.md](fase-6-estudios.md) | Laboratorio y analitos |
| 7 | [fase-7-planes-documentos.md](fase-7-planes-documentos.md) | Planes alimentarios versionados y documentos |
| 8 | [fase-8-calendario-bibliotecas.md](fase-8-calendario-bibliotecas.md) | Agenda, planes base, menús, recetas, biblioteca, configuración |
| 9 | [fase-9-migracion-produccion.md](fase-9-migracion-produccion.md) | Importar datos del prototipo, hardening, backups, go-live |

Dependencias: 0 → 1 → 2 → 3 → 4. Después de 3, las fases 6, 7 y 8 son independientes entre sí. 5 depende de 4 y de los pendientes de la profesional. 9 al final.

## Cómo se ejecuta cada task

Cada task (`T<fase>.<n>`) = **una rama `feature/…` desde `main` actualizado → un PR**. Lo coordina el agente `ceo` (implementa `coding`, valida `qa`). Nadie mergea a `main`: el dueño aprueba el PR en GitHub.

Definición de "hecho" de cualquier task:
- `pnpm typecheck && pnpm lint && pnpm test` en verde.
- Migraciones nuevas con su test pgTAP de RLS (incluye acceso cruzado denegado).
- Funciona en el entorno Docker local (`supabase db reset` aplica todas las migraciones + seed sintético sin errores).
- Sin datos reales en código, seeds, tests ni demos.
- `CLAUDE.md` y `docs/` actualizados si cambió algo de arquitectura.

## Riesgo actual a resolver primero
La migración existente (`20260915005329_create_consultorio_schema.sql`) da **acceso total a `anon`** sobre pacientes y consultas (`using (true)`), y la anon key está en `assets/supabase-config.js`. Cualquiera con la URL puede leer/escribir datos clínicos. Se corrige en **T1.3**; si ya hay datos reales cargados, conviene cerrar esas políticas antes (hotfix).

## Pendientes que debe resolver la profesional
Ver [pendientes-profesional.md](pendientes-profesional.md). Bloquean Fase 5 y partes de 4 y 6, no el resto.
