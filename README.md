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
pnpm db:test   # ejecuta las pruebas pgTAP en la base local
pnpm db:types  # genera packages/types/database.types.ts
pnpm run down  # detiene el entorno local
```

La cuenta sintética del seed es `profesional@example.test`. El flujo de ingreso se incorpora en T1.4.

## Verificaciones

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

`pnpm format` aplica Prettier y `pnpm format:check` verifica el formato.

El prototipo HTML está en `legacy/` como referencia. La [puesta en producción](docs/plan/fase-9-migracion-produccion.md) corresponde a la Fase 9.
