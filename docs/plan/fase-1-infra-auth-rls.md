# Fase 1 — Infraestructura, Auth y RLS

## T1.1 — Monorepo base
- Mover el prototipo a `legacy/` (solo referencia).
- pnpm workspaces: `apps/web` (Vite + React + TS estricto + Tailwind), `packages/{ui,clinical-calculations,types,validation,config}`.
- Scripts raíz: `dev`, `build`, `typecheck`, `lint`, `test`, `test:e2e`. ESLint + Prettier.
- **Acepta:** `pnpm i && pnpm build` funciona en limpio.

## T1.2 — Entorno local con Docker + CI
- Supabase local con el CLI (`supabase start`): Postgres, Auth, Storage, Studio (`localhost:54323`) e Inbucket para mails de prueba, todo en contenedores.
- `docker-compose.yml` con el servicio `web` (Node + pnpm, Vite en `localhost:5173`) apuntando al Supabase local.
- `supabase/seed.sql` con datos **sintéticos** (organización, usuaria de prueba, 3 pacientes ficticios).
- `.env.example` con `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` locales; `.env` fuera de git.
- Scripts raíz: `pnpm run up` (supabase start + compose up), `pnpm run down`, `pnpm db:reset`, `pnpm db:types`, `pnpm db:test`.
- GitHub Actions: typecheck, lint, test y `supabase db start` + pgTAP en cada PR (el CLI corre con Docker en CI).
- **Acepta:** desde un clon limpio, `pnpm run up` deja la app + base local funcionando; checks del PR en verde.
- Vercel y Supabase en la nube se conectan en **T9.0**.

## T1.3 — Esquema de acceso + RLS (cerrar el agujero actual)
- Migración nueva: `organizations`, `profiles`, `organization_members` (rol), `patient_assignments`, `audit_logs`.
- Helpers SQL en el esquema `private` (ver `docs/permisos.md` §4): `is_org_member(org)`, `has_org_role(org, roles text[])`, `can_access_patient(patient)`.
- Eliminar las políticas `using (true)` y los `grant` a `anon` de la migración vieja.
- Renombrar las tablas viejas a `legacy_patients`, `legacy_consultations`, `legacy_evolution_rows`, `legacy_events`, con RLS sin policies y sin grants para `anon`/`authenticated` (solo se leen con service role en T9.1). Ver `docs/erd.md` §12.
- Triggers genéricos `private.set_audit_columns()` (columnas de auditoría de fila), `private.audit_row_change()`, `private.enforce_state_transition()` y `private.guard_finalized_children()` (ver `docs/permisos.md` §3.1 y §4). Patrón de privilegios por columna (`revoke update` de tabla + `grant update (<columnas>)`) para tablas con estado protegido, aplicado por cada fase a sus tablas.
- T2.1 agrega las referencias compuestas de `patient_assignments` y `audit_logs` a la nueva tabla `patients`. Hasta entonces, el helper clínico devuelve falso y el trigger rechaza altas de asignaciones.
- Tests pgTAP: anon no ve nada; usuario de otra organización no ve nada; administrativo no ve tablas clínicas.
- **Acepta:** tests pgTAP en verde; `supabase db lint` y advisors de seguridad sin errores.

## T1.4 — Login y sesión
- Supabase Auth email + contraseña, **sin registro público** (usuarios invitados desde el dashboard o Edge Function de invitación).
- Rutas protegidas, carga de organización y rol, logout, MFA recomendado (TOTP) opcional.
- No mostrar nada clínico hasta validar sesión y permisos.
- **Acepta:** E2E Playwright: login OK, login inválido, ruta protegida redirige.

## T1.5 — Layout y sistema de diseño en código
- `packages/ui`: tokens Tailwind NutriFree, tipografía, botones, inputs, tabla, tarjeta, modal, toast, estado vacío.
- Shell: sidebar, encabezado con buscador, zona horaria `America/Argentina/Buenos_Aires`, formato DD/MM/AAAA, coma decimal.
- Hook "cambios sin guardar".
- **Acepta:** navegación con teclado, contraste AA, responsive.

## T1.6 — Tipos y utilidades compartidas
- Generación de tipos Supabase a `packages/types` (script `pnpm db:types`).
- Utilidades de fecha/número (formato AR, redondeo solo para mostrar).
- **Acepta:** el front no tiene `any` para filas de la base.
