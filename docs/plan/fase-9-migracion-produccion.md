# Fase 9 — Migración de datos, seguridad y producción

## T9.0 — Conectar a Supabase en la nube y Vercel
- Decidir si se reutiliza el proyecto existente (proyecto Supabase existente, ID en el dashboard, no en el repo; hoy con políticas abiertas y tablas viejas) o se crea uno nuevo limpio (recomendado; el viejo queda solo para exportar datos en T9.1).
- `supabase link` + `supabase db push` con todas las migraciones probadas en Docker. Crear bucket privado y usuarias reales (sin seed).
- Proyecto Vercel con root `apps/web`, rewrite SPA, variables `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` de producción (nunca service role). Previews por PR.
- **Acepta:** mismas pruebas pgTAP pasan contra la base en la nube; login real funciona en la URL de Vercel.

## T9.1 — Exportador del prototipo
- Página/script en `legacy/` que exporta a JSON todo lo que haya en `localStorage` y en las tablas viejas (`patients`, `consultations`, `evolution_rows`, `events`).

## T9.2 — Importador con validación
- Pantalla de importación (solo admin): validar con Zod, deduplicar, vista previa, confirmación, registro de errores. Mapeo según `docs/inventario-prototipo.md`.
- Ensayar primero con datos sintéticos; los reales se importan solo en producción y nunca entran al repo.

## T9.3 — Auditoría y exportación
- Vista restringida de `audit_logs`; exportación autorizada de historia clínica de un paciente. Logs técnicos sin datos clínicos.

## T9.4 — Hardening de seguridad
- Advisors de Supabase sin alertas, revisión de RLS/Storage, rotación de anon key (la vieja quedó pública en el repo), MFA para cuentas, headers de seguridad en Vercel (CSP, HSTS).
- Retirar tablas y políticas viejas.

## T9.5 — Respaldo y restauración
- Backup de base y de Storage por separado (el plan gratuito de Supabase no trae PITR: dump programado vía GitHub Action a almacenamiento privado). Probar una restauración real y documentarla. Política de retención.

## T9.6 — Marco legal
- Checklist Ley 25.326 (datos personales) y 26.529 (historia clínica): conservación, confidencialidad, transferencia internacional (región del proyecto Supabase). Documento para que el dueño/profesional valide con asesoría.

## T9.7 — Go-live
- E2E completo del PDF §17 (alta, primera consulta en evolución/carnet, segundo control, Omron, antropometría, comparación, edición auditada, laboratorio, PDF privado, plan versionado, turno superpuesto, archivado, restauración, acceso cruzado denegado).
- Dominio en Vercel, eliminar `legacy/`, actualizar `README.md` y `CLAUDE.md`.
