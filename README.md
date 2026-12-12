# Consultorio NutriFree

Aplicación privada de gestión nutricional para la Lic. Roberta Dagnino.

## Desarrollo local

Usá Node.js 22.12 o posterior dentro de la rama 22, o Node.js 24 o posterior, y la versión de pnpm fijada en `package.json`.

```bash
pnpm install
pnpm dev
```

Vite muestra la URL local de la app. El código web vive en `apps/web/` y los paquetes compartidos en `packages/`.

## Entorno completo con Docker

Con Docker, Docker Compose y Supabase CLI instalados, ejecutá desde la raíz:

```bash
pnpm run up
```

Usá `run` porque `pnpm up` es el alias de `pnpm update`. La app está en [localhost:5173](http://localhost:5173), la API local de Supabase en [localhost:54321](http://localhost:54321), Studio en [localhost:54323](http://localhost:54323) y el correo de prueba en [localhost:54324](http://localhost:54324).

El script obtiene del CLI la URL y la anon key locales para el contenedor web. Para ejecutar Vite directamente en el host con esas variables, copiá `.env.example` a `.env` y completá la anon key que muestra `supabase status`.

```bash
pnpm db:reset  # recrea la base local y carga datos sintéticos
pnpm db:test   # ejecuta las pruebas pgTAP (corré pnpm db:reset antes)
pnpm db:types  # genera packages/types/database.types.ts
pnpm run down  # detiene el entorno local
```

La cuenta sintética del seed es `profesional@example.test`. Para ingresar manualmente, usá «Olvidé mi contraseña» en `/login` y abrí el enlace en el correo de prueba. Playwright prepara una contraseña aleatoria usando el CLI local.

### Habilitar una cuenta

Invitá a la persona desde **Authentication → Users** en Supabase. Antes de darle acceso al consultorio, registrá su UUID de Auth en `profiles` y creá una membresía activa en `organization_members` con la organización y el rol correspondientes. En la primera alta, completá `created_by` del perfil con el mismo UUID. El enlace de invitación lleva a la pantalla para elegir la contraseña. El rol se resuelve desde la membresía en la base.

## Verificaciones

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
supabase start
pnpm db:reset
pnpm test:e2e
```

Para Playwright, dejá libre el puerto 5173. La prueba inicia Vite y usa Supabase local, con la base sembrada.

Las pruebas pgTAP y E2E asumen una base recién reseteada: corré `pnpm db:reset` antes de `pnpm db:test` y antes de cada corrida de `pnpm test:e2e`.

`pnpm format` aplica Prettier y `pnpm format:check` verifica el formato.

Los tipos de Supabase se generan con `pnpm db:types` desde la base local migrada. El archivo se versiona en `packages/types/database.types.ts` y CI verifica que coincida con el esquema. Importá `Database` y los tipos de tablas desde `@nutrifree/types`.

## Alta de pacientes

Ingresá a **Pacientes → Nuevo paciente**. El DNI y el teléfono son opcionales. La fecha de nacimiento se ingresa como DD/MM/AAAA y la ficha administrativa muestra la edad en años cumplidos. La convención del 29/02 sigue la propuesta de `docs/formulas.md`, pendiente de confirmación profesional.

Los componentes compartidos están en `packages/ui` y los tokens en `packages/config/tailwind-preset.css`. Para presentar fechas y números usá `formatDate`, `formatDateTime`, `formatTime` y `formatClinical` desde `@nutrifree/ui`. Para formularios privados, el hook `useUnsavedChanges` y su diálogo se encuentran en `apps/web/src/layout/unsaved-changes.tsx`.

El prototipo HTML está en `legacy/` como referencia. La [puesta en producción](docs/plan/fase-9-migracion-produccion.md) corresponde a la Fase 9.
