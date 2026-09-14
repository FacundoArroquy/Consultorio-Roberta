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

Esta primera versión guarda pacientes y planes en `localStorage`, y los estudios cargados en `IndexedDB` del navegador. Los datos quedan en ese navegador y dispositivo.

La aplicación está dividida por módulo: cada pantalla tiene su propio HTML y comparte `assets/styles.css` y `assets/app.js`. La siguiente etapa puede reemplazar esta capa local por Supabase sin cambiar la navegación ni las pantallas: pacientes, evolución, planes, archivos y usuarios pasarán a persistir en la base de datos y Storage.
