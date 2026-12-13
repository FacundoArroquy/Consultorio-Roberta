# AGENTS.md — Consultorio NutriFree

Instrucciones para cualquier agente de código (Codex, Cursor, Gemini CLI, etc.). Responder siempre en español, breve y directo.

## Qué es
App privada de gestión nutricional para la Lic. Roberta Dagnino. Monorepo pnpm: Vite + React + TypeScript estricto + Tailwind; Supabase (Postgres, Auth, Storage privado, RLS). **Sin API propia**: la autorización y la lógica viven en RLS, funciones RPC y triggers de Postgres. Desarrollo local con Docker (`pnpm run up` inicia solo Supabase; la app corre con `pnpm dev`); Supabase en la nube y Vercel se conectan recién en la Fase 9.

El prototipo HTML se conserva en `legacy/` como referencia. La app web está en `apps/web/`.

## Fuente de verdad
1. `docs/plan/README.md` — decisiones, orden de fases y definición de "hecho".
2. `docs/plan/fase-N-*.md` — las tasks de la fase en curso.
3. `docs/` — `erd.md`, `diccionario-datos.md`, `permisos.md`, `pantallas.md`, `formulas.md`, `plan-pruebas.md`, `diseno.md`, `inventario-prototipo.md`.
4. `docs/plan/pendientes-profesional.md` — pendientes de Roberta y preguntas abiertas.

Si algo de lo que vas a hacer contradice esos documentos, **frená y preguntá**; no lo cambies por tu cuenta.

## Reglas no negociables
- **Git:** una task = una rama `feature/<nombre>` creada desde `main` actualizado = un PR. Nunca push ni merge a `main`; el dueño aprueba a mano en GitHub. No usar `git add .`/`-A`: agregar archivos explícitos.
- **Datos:** nunca datos reales de pacientes en código, seeds, tests, docs ni demos. Solo datos sintéticos. No commitear `.env`, claves ni `.claude/`. No tocar `Base Planes de alimentaacion.html`.
- **Seguridad:** RLS desde la primera migración de cada tabla, con test pgTAP que incluya acceso cruzado denegado. La `service_role` nunca va al frontend. Nada de historia clínica en `localStorage`. Sin datos clínicos en logs.
- **Mock:** no usar ni referenciar `isMockMode()`, `MOCK_*` ni código de mock. Todo es Supabase.
- **Clínica:** no inventar fórmulas, coeficientes ni criterios. Los cálculos salen de `docs/formulas.md`. Las fórmulas marcadas **bloqueada / pendiente** (Poortmans, masa adiposa 2, Lee, multicompartimental, pediatría, HOMA-IR, no HDL, cintura/talla) **no se implementan**. No diagnosticar ni prescribir automáticamente. Dato faltante o inválido = `null`/"—", nunca cero.
- **Formato:** DD/MM/AAAA, coma decimal en pantalla, zona `America/Argentina/Buenos_Aires`. Guardar precisión original; redondear solo al mostrar.
- **Alcance:** nada fuera de la task (sin FastAPI, Go, IA, correo, SMS, WhatsApp ni portal de pacientes).

## "Hecho" para cualquier task
- `pnpm typecheck && pnpm lint && pnpm test` en verde.
- `supabase db reset` aplica migraciones y seed sintético sin errores; tests pgTAP en verde.
- Casos del caso sintético y de error de `docs/plan-pruebas.md` pasan si la task toca cálculos.
- `CLAUDE.md`, `AGENTS.md` y `docs/` actualizados si cambió la arquitectura.
- PR abierto contra `main` con resumen y forma de probarlo.

## Cómo trabajar
Leé la fase y los documentos que cita, hacé un plan corto, implementá en commits chicos, corré las verificaciones, y reportá qué quedó sin verificar. Si dependés de un pendiente de Roberta, dejalo marcado en vez de suponer.
