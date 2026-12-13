# Runbook de seguridad para producción (T9.4)

Pasos que hace el dueño en los paneles de Supabase y Vercel. Ninguno se puede hacer desde el repo. **Orden importa**: primero migrar los datos, después retirar lo viejo.

## 1. Antes de retirar nada
- [ ] Datos del prototipo exportados (T9.1) e importados (T9.2); conteos verificados contra el JSON.
- [ ] El JSON guardado en un lugar privado (fuera del repo) hasta cerrar la migración.

## 2. Rotar la clave pública vieja
La anon key del proyecto viejo está en el historial de git (`legacy/assets/supabase-config.js`).
- **Proyecto nuevo y limpio (recomendado, T9.0):** el proyecto viejo ya no se usa. Pausarlo o eliminarlo después de la sección 3. No hay nada que rotar en el nuevo: sus claves nunca estuvieron en el repo.
- **Si se reutiliza el proyecto viejo:** Project Settings → API → regenerar el JWT secret (invalida anon y service role viejas) y actualizar `VITE_SUPABASE_ANON_KEY` en Vercel.

## 3. Retirar tablas y políticas viejas (irreversible)
Las tablas `legacy_patients`, `legacy_consultations`, `legacy_evolution_rows` y `legacy_events` ya no son legibles desde la app (solo `service_role`). Cuando la importación esté verificada, en el SQL Editor:

```sql
drop table public.legacy_events, public.legacy_evolution_rows,
  public.legacy_consultations, public.legacy_patients;
```

## 4. Supabase
- [ ] Database → Advisors (Security y Performance): sin alertas en rojo.
- [ ] Authentication → desactivar "Allow new users to sign up" (las cuentas las crea el admin) y confirmar el correo.
- [ ] Authentication → habilitar MFA (TOTP). Cada usuaria lo activa en Configuración → Verificación en dos pasos.
- [ ] Storage: los buckets `patient-files` y `org-resources` deben figurar como privados.
- [ ] La `service_role key` solo en el panel de Supabase; nunca en Vercel ni en el repo.

## 5. Vercel
- Root del proyecto: `apps/web`. Los headers (CSP, HSTS, X-Frame-Options, etc.) y el rewrite SPA están en `apps/web/vercel.json`.
- Variables de producción: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (la **anon** del proyecto nuevo).
- Después del primer deploy, revisar en la consola del navegador que la CSP no bloquee nada (login, vista previa de PDF, descarga de estudios).
- Si se usa un dominio propio de Supabase, agregarlo a `connect-src`, `img-src` y `frame-src` de la CSP.

## 6. Limpiar los navegadores del prototipo
Cuando todo esté verificado: borrar los datos del sitio (localStorage e IndexedDB) en cada navegador donde se usó el prototipo.
