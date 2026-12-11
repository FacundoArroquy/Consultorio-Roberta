# Sistema de diseño NutriFree (T0.7)

Fuente: `Prompt_maestro_Consultorio_NutriFree.pdf` v1.0, §02 "Identidad y navegación" y §17 "Contrato de visualización".
Estado: **propuesta para validar con Roberta**. Se implementa en T1.5 (`packages/ui` + preset Tailwind en `packages/config`).

Principio rector: la usuaria no es técnica. **Menos pasos, menos texto, mensajes claros, nada que dependa de saber "cómo funciona por dentro".**

> **Nota sobre el prototipo actual.** `assets/*.css` usa otra paleta (`--pine #7fa391`, `--sage`, `--clay #dfa17c`, `--ink #2c433c`) y tipografías DM Sans / Fraunces / Work Sans. **No se arrastran**: la app nueva usa solo la identidad NutriFree del PDF. Del prototipo se conserva la idea de tarjetas con bordes suaves y radio generoso.

---

## 1. Color

### 1.1 Paleta de marca (confirmada contra el PDF §02)

| Token | Hex | Nombre |
|---|---|---|
| `nf-verde` | `#89B8AD` | Verde NutriFree |
| `nf-terracota` | `#8E4B28` | Terracota |
| `nf-verde-oscuro` | `#183B33` | Verde oscuro |
| `nf-crema` | `#F7F4E9` | Crema |
| `nf-lima` | `#DCE97E` | Lima |
| `nf-blanco` | `#FFFFFF` | Blanco |
| `nf-negro` | `#111113` | Negro |

El PDF define: **fondo crema, textos verde oscuro, acentos terracota**. No define colores de error/éxito/advertencia: se proponen abajo como tokens funcionales (no son de marca).

### 1.2 Roles

| Rol | Token | Uso |
|---|---|---|
| Fondo de página | `nf-crema` | Fondo general de la app |
| Superficie | `nf-blanco` | Tarjetas, tablas, modales, inputs |
| Texto principal | `nf-verde-oscuro` | Todo el texto de cuerpo y títulos |
| Acento | `nf-terracota` | Títulos de sección pequeños, links, ítem activo de pestañas, iconos destacados |
| Primario (botón principal) | fondo `nf-verde-oscuro`, texto `nf-crema` | Una sola acción principal por pantalla |
| Secundario | borde `nf-verde-oscuro`, texto `nf-verde-oscuro`, fondo transparente | Acciones secundarias |
| Sidebar | fondo `nf-verde-oscuro`, texto `nf-crema`; ítem activo fondo `nf-lima` + texto `nf-verde-oscuro` | Navegación |
| Decorativo / superficies suaves | `nf-verde` | Franja superior, ilustraciones, fondos de chips, barras de gráficos. **Nunca texto sobre crema/blanco** |
| Resaltado | `nf-lima` | Destacar novedades, ítem activo, marcador de "objetivo" en gráficos (con texto oscuro encima) |
| Foco | anillo 2 px `nf-verde-oscuro` + separación 2 px (sobre fondos claros); anillo `nf-lima` (sobre sidebar oscuro) | Foco de teclado |
| Texto secundario | `nf-gris-texto` `#5C6660` (propuesto) | Ayudas, fechas, etiquetas de unidad |
| Borde de inputs | `nf-verde-700` `#4D7A70` (propuesto) | Bordes de campos y controles (contraste no-texto ≥ 3:1) |
| Divisores decorativos | `nf-linea` `#D9D2BC` (propuesto) | Separadores de tabla/tarjeta (no son límites de control) |
| Error | `nf-error` `#B42318` + fondo `#FBEAEA` | Errores inline, banners de error |
| Éxito | `nf-exito` `#1E6B4F` + fondo `#E6F2EC` | Toasts de guardado, estado "finalizada" |
| Advertencia | borde/ícono `#A15C00` + fondo `#FDF1E0`, **texto `nf-verde-oscuro`** | Avisos que no bloquean (plausibilidad, cambios sin guardar) |
| Valor SISTEMA (calculado) | fondo `nf-sistema` `#E7F0ED` (tinte de verde) | Fondo de los campos calculados (ver §4.9) |

> El error (`#B42318`) es rojo y la terracota es marrón; para no confundirlos, **el error siempre lleva ícono y texto**, y la terracota nunca se usa para comunicar estado.

### 1.3 Contraste WCAG 2.1 (ratios calculados)

Mínimos: texto normal **4,5:1** (AA), texto grande ≥ 18,66 px negrita o 24 px **3:1**, componentes/foco **3:1**.

| Texto / elemento | Fondo | Ratio | Resultado |
|---|---|---|---|
| verde oscuro `#183B33` | crema `#F7F4E9` | 11,1:1 | AA y AAA ✅ |
| verde oscuro | blanco | 12,3:1 | AA y AAA ✅ |
| verde oscuro | lima `#DCE97E` | 9,3:1 | AA y AAA ✅ |
| verde oscuro | verde `#89B8AD` | 5,6:1 | AA ✅ (chips, botones sobre verde) |
| verde oscuro | sistema `#E7F0ED` | 10,6:1 | AA y AAA ✅ |
| crema | verde oscuro (botón primario, sidebar) | 11,1:1 | AA y AAA ✅ |
| lima | verde oscuro (foco en sidebar) | 9,3:1 | ✅ |
| terracota `#8E4B28` | crema | 6,0:1 | AA ✅ |
| terracota | blanco | 6,6:1 | AA ✅ |
| crema | terracota (botón de acento, si se usa) | 6,0:1 | AA ✅ |
| gris texto `#5C6660` | crema / blanco | 5,4:1 / 6,0:1 | AA ✅ |
| borde input `#4D7A70` | blanco / crema | 4,9:1 / 4,4:1 | ≥ 3:1 ✅ (no-texto) |
| error `#B42318` | crema / blanco / `#FBEAEA` | 6,0 / 6,6 / 5,7:1 | AA ✅ |
| éxito `#1E6B4F` | crema / blanco / `#E6F2EC` | 5,8 / 6,4 / 5,6:1 | AA ✅ |
| advertencia `#A15C00` (borde/ícono) | `#FDF1E0` | 4,7:1 | ≥ 3:1 ✅ (no se usa para texto chico) |
| **verde `#89B8AD`** | crema / blanco | **2,0:1 / 2,2:1** | ❌ **No usar para texto ni bordes de campos** |
| **lima** | crema / blanco | 1,2:1 / 1,3:1 | ❌ Solo como fondo con texto oscuro |
| terracota | verde oscuro | 1,9:1 | ❌ No combinar |
| verde | terracota | 3,0:1 | ❌ para texto |

Conclusión: la paleta funciona si **el texto siempre es verde oscuro (o crema sobre verde oscuro)**, la terracota solo como acento de texto sobre claro, y el verde y la lima como superficies.

### 1.4 Colores en gráficos (Recharts)

- Serie principal: `nf-verde-oscuro`; segunda serie: `nf-terracota`; tercera: `nf-verde-700`; cuarta: `#A15C00`.
- Objetivo: línea **punteada** `nf-terracota` con rótulo "Objetivo" (no solo color).
- Rango de referencia (laboratorio): banda `nf-lima` al 40 % de opacidad con rótulo.
- Cada serie además usa **forma de punto distinta** (círculo, cuadrado, triángulo, rombo) para no depender del color.
- Sin suavizado (`type="linear"`), sin conectar faltantes (`connectNulls={false}`), tooltip con valor exacto, unidad, fecha DD/MM/AAAA y método.

---

## 2. Tipografía

- **Familia oficial: Glacial Indifference** (PDF §02). ⚠️ **Pendiente profesional (#7):** archivos originales de la fuente (y licencia de uso web). Se auto-hospeda en `packages/ui/fonts/` (sin Google Fonts ni CDN de terceros).
- **Fallback:** `"Glacial Indifference", "Century Gothic", "Avenir Next", "Segoe UI", system-ui, sans-serif`. Mientras no estén los archivos, la app usa el fallback sin bloquear el desarrollo.
- Glacial Indifference tiene solo Regular y Bold: no se simulan pesos intermedios.
- Números en tablas: `font-variant-numeric: tabular-nums` para que las columnas alineen.

| Estilo | Tamaño / interlineado | Peso | Uso |
|---|---|---|---|
| `display` | 32 / 40 px | Bold | Título de pantalla (solo login e inicio) |
| `h1` | 24 / 32 px | Bold | Título de pantalla |
| `h2` | 20 / 28 px | Bold | Título de sección / tarjeta |
| `h3` | 16 / 24 px | Bold, terracota, mayúsculas con tracking | Rótulo de bloque ("MEDICIONES") |
| `body` | 16 / 24 px | Regular | Texto general e inputs (**mínimo 16 px**: evita zoom en celular y es más legible) |
| `small` | 14 / 20 px | Regular | Ayudas, unidades, fechas secundarias |
| `micro` | 12 / 16 px | Regular | Solo pie de gráficos/PDF; nunca información crítica |

## 3. Logo

- **Usar únicamente el logo original. No reconstruirlo, redibujarlo, vectorizarlo ni recolorearlo.** ⚠️ **Pendiente profesional (#7):** archivos originales (idealmente SVG + PNG en versión clara y oscura).
- Mientras no esté: placeholder de texto "NutriFree" en Glacial/fallback, claramente marcado como provisorio en el código (`LogoPlaceholder`). No se publica a producción con el placeholder.
- Área de respeto: al menos la altura de la "N" alrededor. Tamaño mínimo: 24 px de alto en sidebar, 32 px en login y PDF.
- Sobre fondo oscuro (sidebar) usar la versión clara del original, si existe; si no, fondo crema detrás del logo.

## 4. Componentes base

Espaciado en escala de 4 px (4, 8, 12, 16, 24, 32, 48). Radio: 8 px controles, 12 px tarjetas, 16 px modales. Sombras mínimas (solo modales y menús).

### 4.1 Sidebar
- Fondo `nf-verde-oscuro`, ancho 240 px en escritorio; en tablet se colapsa a íconos con tooltip; en celular, menú hamburguesa a pantalla completa.
- Ítems con **ícono + texto** (nunca solo ícono en la versión expandida), alto mínimo 44 px.
- Ítem activo: fondo `nf-lima`, texto `nf-verde-oscuro`, además `aria-current="page"` y barra lateral de 4 px (no solo color).
- Logo arriba; usuaria + "Cerrar sesión" abajo.

### 4.2 Encabezado de app
- Barra superior con **buscador de pacientes** (atajo `/`), título de pantalla y menú de usuaria.

### 4.3 Encabezado de paciente
- Fijo (sticky) en todas las rutas `/pacientes/:id/*`, fondo blanco con borde inferior `nf-linea`.
- Contenido: **Nombre Apellido** (h2) · edad ("34 años") · chip de estado · "Última consulta: 15/03/2026".
- Debajo, pestañas: Ficha · Consultas · Evolución · Carnet · Antropometría · Estudios · Planes · Documentos. Pestaña activa: texto terracota + subrayado 3 px.
- Botón "Cambiar paciente" que abre el buscador (dispara el aviso de cambios sin guardar si corresponde).

### 4.4 Tarjetas
- Fondo blanco, radio 12 px, borde 1 px `nf-linea`, padding 16–24 px.
- **Tarjeta de indicador** (Evolución/Inicio): rótulo (small, gris), valor grande (h1, tabular), unidad al lado (small), fecha del valor debajo ("al 15/03/2026"), Δ con signo explícito ("−5,0 kg · −5,88 %") y **flecha + texto**, sin verde/rojo de "bueno/malo" (el PDF prohíbe juicio automático).

### 4.5 Tablas
- Encabezado fondo crema, texto bold; filas con divisor `nf-linea`; hover tinte crema.
- Números alineados a la derecha, `tabular-nums`, unidad en el encabezado ("Peso (kg)") en lugar de repetirla en cada celda.
- Faltante: "—" con `aria-label="sin dato"`.
- Tablas anchas (comparativa ISAK): primera columna fija y scroll horizontal con sombra indicadora.
- En celular: tarjetas apiladas, salvo tablas comparativas (scroll horizontal).

### 4.6 Formularios
- **Label siempre visible arriba del campo** (nunca solo placeholder). Obligatorios: "(obligatorio)" en texto, no solo asterisco.
- **Unidad como sufijo fijo dentro del campo** ("kg", "cm", "mm", "%", "mmHg", "lpm"), también anunciada por lector de pantalla (`aria-describedby`).
- Texto de ayuda debajo, en `small` gris ("Sugerida de la consulta del 01/03/2026").
- Valor de referencia anterior al costado, nunca dentro del campo ("Anterior: 85,0 kg").
- **Error inline**: debajo del campo, ícono + texto `nf-error`, borde del campo 2 px `nf-error`; se valida al salir del campo y al guardar, no mientras se escribe. Si hay varios: resumen arriba con links a cada campo y foco al primero.
- **Advertencia (no bloquea)**: ícono + texto en bloque `#FDF1E0` ("Este valor es poco habitual. Revisalo antes de guardar.").
- Inputs numéricos aceptan coma o punto al tipear; se muestran siempre con coma.
- Agrupar en bloques con título h3; secciones largas plegables.
- Botón principal a la derecha abajo y repetido en barra fija inferior en formularios largos.

### 4.7 Estados vacíos
- Ilustración simple o ícono en `nf-verde` (decorativo, `aria-hidden`), **una frase que explica qué va a aparecer acá** y **un botón con la acción siguiente**. Sin jerga ("registro", "entidad", "null").
- Ejemplo: "Este paciente todavía no tiene consultas. La primera consulta alimenta automáticamente Evolución y Carnet." → [Nueva consulta]. Textos concretos por pantalla en `docs/pantallas.md`.

### 4.8 Toasts
- Abajo a la derecha (abajo centrado en celular), máximo 1 visible a la vez.
- Éxito: 5 s, ícono ✓ + texto ("Consulta guardada."). Error: **no se cierra solo**, con botón "Reintentar" si aplica.
- Acciones reversibles (archivar): botón "Deshacer" durante 10 s.
- `role="status"` (éxito) / `role="alert"` (error). Nunca muestran datos clínicos ni nombres completos en mensajes técnicos.

### 4.9 Valores SISTEMA vs INGRESO
Tienen que distinguirse **sin depender del color**:

| | INGRESO | SISTEMA |
|---|---|---|
| Fondo | blanco | `nf-sistema` `#E7F0ED` |
| Borde | 1 px `nf-verde-700` | sin borde (no parece editable) |
| Ícono | — | ícono de calculadora a la izquierda |
| Rótulo | label normal | label + chip "Calculado" |
| Interacción | editable | solo lectura (`aria-readonly`), tooltip/ayuda "Se calcula con: peso y talla · fórmula `imc` v1" |
| Dato faltante | campo vacío | "—" + ayuda "Falta: talla" |
| Estimaciones de equipo | — | chip adicional "Estimación Omron" |
| Método no aprobado | — | chip "Método no aprobado" y sin valor |

### 4.10 Aviso de cambios sin guardar
- Indicador discreto en el encabezado del formulario: "Cambios sin guardar" (punto + texto).
- Al salir de la pantalla, cambiar de paciente o cerrar pestaña: diálogo "Tenés cambios sin guardar. ¿Qué querés hacer?" → [Guardar y salir] [Salir sin guardar] [Seguir editando] (foco inicial en "Seguir editando").
- Si la sesión vence con cambios pendientes: avisar antes de redirigir y conservar el formulario en memoria (nunca en `localStorage`, por ser datos clínicos).

### 4.11 Diálogos de confirmación
- Solo para acciones irreversibles o con consecuencias: finalizar consulta, marcar entregado, archivar, cancelar turno, aprobar método, exportar historia clínica.
- Título = pregunta concreta ("¿Finalizar la consulta del 15/03/2026?"), una frase de consecuencia, botón de acción con **verbo específico** ("Finalizar consulta", nunca "Aceptar"), botón "Cancelar" con foco inicial.
- **Corregir con motivo**: diálogo con campo "Motivo de la corrección (obligatorio)" y explicación "Queda registrado quién, cuándo y por qué."
- Esc cierra; el foco vuelve al botón que lo abrió.

### 4.12 Chips de estado
Texto siempre visible ("Borrador", "Finalizada", "Entregado", "Archivado") + color suave de fondo. Nunca un punto de color solo.

## 5. Formato argentino

Implementado en utilidades compartidas (T1.6). **Se guarda con precisión original; se redondea solo para mostrar.**

| Tipo | Formato | Ejemplo |
|---|---|---|
| Fecha | DD/MM/AAAA | 15/03/2026 |
| Fecha y hora | DD/MM/AAAA HH:MM (24 h) | 15/03/2026 10:30 |
| Hora en textos | HH:MM h | 10:30 h |
| Zona horaria | `America/Argentina/Buenos_Aires` para mostrar y para "hoy"; en base `timestamptz` (UTC) y `date` para fechas clínicas | — |
| Decimal | coma | 24,7 |
| Miles | punto | 1.850 kcal |
| Negativos | signo menos tipográfico | −5,0 kg |
| Porcentaje | número + espacio + % | 5,88 % |
| Puntos porcentuales | "pp" | −3,0 pp |
| Unidad | espacio entre número y unidad | 80,0 kg · 180,0 cm · 12,0 mm |
| Faltante | — | — |

API: `Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })` para fechas. Para números, **formateador propio** `formatClinical` (`packages/clinical-calculations`, re-exportado por `packages/ui`) que usa `Intl.NumberFormat('es-AR')` solo para decimales y miles, y después reemplaza el guion por el signo menos U+2212 (`−`) y arma `número + espacio + %` / `pp` / unidad, porque `Intl.NumberFormat('es-AR')` devuelve `-` y pega el `%` sin espacio. Es el único formateador para UI, PDF y tooltips; se prueba con CALC-020.

**Precisión al mostrar (PDF §10):** peso, talla, perímetros, pliegues e IMC → 1 decimal; ICC → 2; composición en kg → hasta 2; laboratorio → según informe (se respeta lo cargado).

**Unidades por defecto:** peso kg · talla/perímetros/diámetros cm · pliegues mm · PA mmHg · FC lpm · energía kcal · macros g · hidratación en texto libre (unidad a confirmar, ver `diccionario-datos.md`) · Omron grasa/músculo % y visceral "nivel" (sin unidad física).

## 6. Accesibilidad (objetivo WCAG 2.1 AA)

- **Foco visible** en todo elemento interactivo (§1.2), nunca `outline: none` sin reemplazo.
- **Objetivos táctiles** ≥ 44 × 44 px (botones, ítems de menú, celdas clicables); separación ≥ 8 px entre acciones destructivas y otras.
- **No depender solo del color:** estados con texto, errores con ícono + texto, series de gráficos con forma de punto y leyenda, objetivo con línea punteada y rótulo.
- **Labels** asociados a cada input; unidades y ayudas vía `aria-describedby`; errores con `aria-invalid` y `aria-errormessage`.
- **Teclado:** todo operable sin mouse; orden de tabulación lógico; link "Saltar al contenido"; Esc cierra diálogos; trampa de foco en modales; atajo `/` para buscar paciente.
- **Gráficos:** cada uno con título, descripción breve y botón "Ver como tabla".
- **Lector de pantalla:** toasts con `role="status"`/`"alert"`; carga con `aria-busy`; títulos de página únicos por ruta.
- **Movimiento:** respetar `prefers-reduced-motion` (sin animaciones decorativas).
- **Zoom** al 200 % sin pérdida de contenido; diseño responsive desde 360 px.
- **Idioma:** `lang="es-AR"`.

## 7. Propuesta de preset Tailwind (`packages/config/tailwind-preset`)

Referencia para T1.5 (no es código a crear en esta fase):

```ts
// packages/config/tailwind-preset.ts
export default {
  theme: {
    extend: {
      colors: {
        nf: {
          verde: '#89B8AD',
          'verde-700': '#4D7A70',
          'verde-oscuro': '#183B33',
          terracota: '#8E4B28',
          crema: '#F7F4E9',
          lima: '#DCE97E',
          blanco: '#FFFFFF',
          negro: '#111113',
          'gris-texto': '#5C6660',
          linea: '#D9D2BC',
          sistema: '#E7F0ED',
        },
        estado: {
          error: '#B42318',
          'error-fondo': '#FBEAEA',
          exito: '#1E6B4F',
          'exito-fondo': '#E6F2EC',
          aviso: '#A15C00',
          'aviso-fondo': '#FDF1E0',
        },
      },
      fontFamily: {
        sans: ['"Glacial Indifference"', '"Century Gothic"', '"Avenir Next"', '"Segoe UI"', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        micro: ['12px', '16px'],
        small: ['14px', '20px'],
        body: ['16px', '24px'],
        h3: ['16px', '24px'],
        h2: ['20px', '28px'],
        h1: ['24px', '32px'],
        display: ['32px', '40px'],
      },
      borderRadius: { control: '8px', card: '12px', modal: '16px' },
      minHeight: { touch: '44px' },
      minWidth: { touch: '44px' },
      ringColor: { DEFAULT: '#183B33' },
      ringOffsetColor: { DEFAULT: '#F7F4E9' },
    },
  },
};
```

Reglas para el equipo: usar solo tokens `nf-*`/`estado-*` (lint que prohíba hex sueltos en `apps/web`); nunca `text-nf-verde` ni `text-nf-lima` sobre fondos claros.

## 8. Pendientes de diseño

| Tema | Estado |
|---|---|
| Archivos originales del logo (claro/oscuro) | ⚠️ Pendiente profesional (#7) |
| Archivos y licencia web de Glacial Indifference | ⚠️ Pendiente profesional (#7) |
| Colores funcionales (error/éxito/aviso/sistema) propuestos | A validar con Roberta |
| Uso de lima como ítem activo del sidebar | A validar con Roberta |
| Prototipo en Figma (opcional según T0.7) | No iniciado |
