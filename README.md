# Consultorio NutriFree

Aplicación privada de gestión nutricional para la Lic. Roberta Dagnino.

## Desarrollo local

Usá Node.js 22.12 o posterior dentro de la rama 22, o Node.js 24 o posterior, y la versión de pnpm fijada en `package.json`.

```bash
pnpm install
pnpm dev
```

Vite muestra la URL local de la app. El código web vive en `apps/web/` y los paquetes compartidos en `packages/`.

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

El prototipo HTML está en `legacy/` como referencia. Consultá el [plan de implementación](docs/plan/README.md) para seguir el entorno local con Supabase y la puesta en producción.
