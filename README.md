# Consultorio 2.0

Aplicación web estática para organizar fichas de pacientes, evolución, carnet, planes, estudios y material de consulta.

## Ejecutar localmente

Instalá las dependencias una sola vez:

```bash
npm install
```

Para iniciar el modo desarrollo:

```bash
npm run dev
```

Después abrí la URL que muestra Vite, normalmente `http://localhost:5173`.

Para verificar la versión de producción localmente:

```bash
npm run build
npm run preview
```

## Publicar en Vercel

Importá este repositorio en Vercel o ejecutá `vercel` desde esta carpeta. No hace falta un build command: `vercel.json` configura la página principal y Vercel sirve los archivos estáticos.

## Estado de los datos

La aplicación puede persistir pacientes, consultas, evolución y eventos en Supabase. La configuración pública está en `assets/supabase-config.js`; completá `CONSULTORIO_SUPABASE_ANON_KEY` con la anon/public key del proyecto. No pongas la `service_role` en ese archivo ni en código frontend.

Si falta la anon key o Supabase no responde, la app sigue funcionando con `localStorage` como respaldo del navegador.

La migración de base de datos está en `supabase/migrations/20260915005329_create_consultorio_schema.sql`. Para aplicarla en un proyecto con acceso:

```bash
supabase link --project-ref mcvixyjdoalkavzdkvef
supabase db push --linked
```

También se puede ejecutar el SQL de la migración desde el SQL editor de Supabase.
