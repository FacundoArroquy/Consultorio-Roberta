# Inventario de pantallas y matriz vista / campos / cálculos (T0.4)

Fuente: `Prompt_maestro_Consultorio_NutriFree.pdf` v1.0, §02–§16, y `docs/plan/`.
Estado: **propuesta para validar con Roberta y el dueño**. Nada de esto está implementado.

## Convenciones de este documento

- **INGRESO**: lo que escribe o elige la profesional. Se indica unidad y validación.
- **SISTEMA**: lo que calcula o recupera la app. Se referencia el id de fórmula de `docs/formulas.md` (ej. `imc`). Si un id no coincide con el catálogo final, manda `docs/formulas.md`.
- **VISTA**: cómo se muestra (tarjetas, tablas, gráficos) y qué acciones hay.
- **Roles**: los de `organization_members.role` en `docs/permisos.md`: `admin` (propietaria/admin), `nutricionista`, `administrativo` (secretaría, sin acceso clínico por defecto). La matriz de detalle vive en `docs/permisos.md`; acá solo se indica quién ve la pantalla. Toda restricción se aplica en Postgres (RLS/RPC); ocultar en la UI es solo comodidad.
- **Validación**: "bloquea" = no deja guardar; "avisa" = deja guardar pero muestra advertencia. Los rangos de plausibilidad marcados "a validar" son propuestas, no criterio clínico.
- Números con coma decimal, fechas DD/MM/AAAA, hora 24 h, zona `America/Argentina/Buenos_Aires` (ver `docs/diseno.md`).
- Dato faltante = "—" (nunca 0). Derivados con dato faltante = "—" con ayuda "Falta: talla".
- Ejemplos con datos ficticios ("Paciente Demo"). Nunca datos reales.

### Reglas comunes a todas las pantallas clínicas

1. No se muestra nada clínico hasta verificar sesión, organización, rol y acceso al paciente.
2. Toda pantalla bajo `/pacientes/:id/*` muestra el **encabezado de paciente** (nombre, edad, estado, última consulta). Si el `:id` no existe o no hay acceso: pantalla "No encontramos este paciente" (mismo mensaje en ambos casos, para no revelar si existe).
3. Cambiar de paciente limpia formularios y caché clínica. Si hay cambios sin guardar, primero aparece el aviso de cambios sin guardar.
4. Valores SISTEMA nunca son editables; se distinguen visualmente de INGRESO (ver `docs/diseno.md` §Componentes).
5. Registros finalizados/entregados no se editan: se **corrigen con motivo** (queda en `audit_logs`) o se crea **nueva versión**.
6. Archivar nunca borra. Todo lo archivado se puede restaurar (solo `admin`/`nutricionista`, según `docs/permisos.md`).

---

## Tabla resumen: ruta → fase

| Ruta | Pantalla | Roles | Fase / task |
|---|---|---|---|
| `/login` | Acceso | público (sin sesión) | F1 · T1.4 |
| `/inicio` | Inicio / dashboard | admin, nutricionista, administrativo (sin datos clínicos) | F8 · T8.2 (en F1 queda un inicio vacío con accesos) |
| `/pacientes` | Listado de pacientes | admin, nutricionista, administrativo (solo administrativos) | F2 · T2.2 |
| `/pacientes/nuevo` | Alta de paciente | admin, nutricionista, administrativo | F2 · T2.1 |
| `/pacientes/:id/ficha` | Ficha clínica y anamnesis | admin, nutricionista | F2 · T2.3–T2.7 |
| `/pacientes/:id/consultas` | Consultas (historial + nueva) | admin, nutricionista | F3 · T3.2–T3.5 |
| `/pacientes/:id/consultas/:consultaId` | Detalle / formulario de consulta | admin, nutricionista | F3 · T3.2–T3.5 |
| `/pacientes/:id/evolucion` | Evolución (incluye objetivos) | admin, nutricionista | F3 · T3.6–T3.7 |
| `/pacientes/:id/carnet` | Carnet PDF | admin, nutricionista | F3 · T3.8 |
| `/pacientes/:id/antropometria` | Antropometría ISAK (comparativa + proforma) | admin, nutricionista | F4 · T4.1–T4.7 (métodos avanzados F5) |
| `/pacientes/:id/estudios` | Estudios de laboratorio | admin, nutricionista | F6 · T6.1–T6.4 |
| `/pacientes/:id/planes` | Planes alimentarios | admin, nutricionista | F7 · T7.2–T7.3 |
| `/pacientes/:id/intercambios` | Intercambios (registro externo) — solo si se conserva | admin, nutricionista | F7 · T7.4 |
| `/pacientes/:id/documentos` | Documentos del paciente | admin, nutricionista | F7 · T7.1 |
| `/calendario` | Agenda de turnos | admin, nutricionista, administrativo | F8 · T8.1 |
| `/planes-base` | Planes base | admin, nutricionista | F8 · T8.3 |
| `/menus` | Menús | admin, nutricionista | F8 · T8.4 |
| `/recetas` | Recetas | admin, nutricionista | F8 · T8.5 |
| `/biblioteca` | Biblioteca | admin, nutricionista | F8 · T8.6 |
| `/configuracion` | Configuración (datos, horarios, miembros, métodos) | admin (miembros y métodos); nutricionista (sus datos profesionales) | F8 · T8.7 (métodos: F5 · T5.1) |
| `/configuracion/auditoria` | Auditoría y respaldo | admin | F9 · T9.3, T9.5 |
| `/configuracion/importar` | Importar datos del prototipo | admin | F9 · T9.2 |
| (sitio aparte) | Landing pública de servicios | público | **Decisión abierta** (ver abajo) |

> **Landing pública.** No forma parte de la app privada. Propuesta de `pendientes-profesional.md`: sitio estático aparte (`apps/landing` o sitio separado), sin login, sin acceso a Supabase con datos clínicos y sin formularios que guarden datos de pacientes. **Decisión abierta: ¿se mantiene la landing actual?** Hasta decidirlo, no se planifica en ninguna fase.

> **Objetivos clínicos.** El PDF los describe (§07) pero no les asigna ruta. Propuesta: panel "Objetivos" dentro de `/pacientes/:id/evolucion` (y acceso rápido desde la consulta), para no sumar otra pantalla. **A validar con Roberta.**

> **Informes PDF** (§15): no son una pantalla propia; cada vista (carnet, evolución, antropometría, estudios, planes, menús) tiene su botón "Generar PDF" que usa el generador común (T7.5).

---

## Navegación (sidebar)

Orden propuesto, pensado para el día a día de una sola profesional:

1. Inicio
2. Pacientes
3. Calendario
4. — Recursos — Planes base · Menús · Recetas · Biblioteca
5. Configuración (abajo, separada)

Dentro de un paciente, pestañas horizontales bajo el encabezado: **Ficha · Consultas · Evolución · Carnet · Antropometría · Estudios · Planes · Documentos** (+ Intercambios si se conserva). La administrativa no ve el menú de recursos clínicos ni las pestañas clínicas.

---

## `/login` — Acceso

- **Propósito:** entrar a la app. Sin registro público; las cuentas se crean por invitación.
- **Roles:** sin sesión. Con sesión válida redirige a `/inicio`.
- **INGRESO:**
  | Campo | Tipo | Validación |
  |---|---|---|
  | Correo | email | bloquea: obligatorio, formato email |
  | Contraseña | texto oculto, con botón "Mostrar" | bloquea: obligatorio |
  | Código de 6 dígitos (solo si tiene MFA) | numérico | bloquea: 6 dígitos |
- **SISTEMA:** autenticación Supabase Auth; resolución de organización y rol; redirección a la ruta pedida originalmente.
- **VISTA:** logo original, formulario centrado, link "Olvidé mi contraseña" (envío de mail de recuperación de Supabase Auth).
- **Acciones:** Entrar · Olvidé mi contraseña · Cerrar sesión (desde el menú de usuario, en cualquier pantalla).
- **Errores y mensajes:**
  - Credenciales inválidas: "El correo o la contraseña no son correctos." (mensaje único, no revela si el correo existe).
  - Usuario sin organización: "Tu cuenta todavía no está habilitada. Pedile acceso a la administradora."
  - Sin conexión: "No hay conexión a internet. Revisá tu red y probá de nuevo."
  - Sesión vencida en cualquier pantalla: vuelve a `/login` con "Tu sesión se cerró por seguridad. Ingresá de nuevo." Si había cambios sin guardar, se avisa antes (ver diseño).

## `/inicio` — Inicio / dashboard

- **Propósito:** ver de un vistazo el día y lo pendiente.
- **Roles:** admin, nutricionista (todo); administrativo (solo turnos y contadores no clínicos).
- **INGRESO:** filtro de período (Hoy / Esta semana / Este mes / rango DD/MM/AAAA) y profesional (solo si hay más de una).
- **SISTEMA:** turnos de hoy y próximos; pacientes activos por estado; altas del mes; consultas realizadas en el período; planes en `borrador` o `pendiente_revision`; consultas en borrador; pacientes recientes. **Nunca** promedia peso/IMC entre pacientes.
- **VISTA:** tarjetas de conteo (cada una es un link al listado filtrado), agenda del día, accesos rápidos "Nuevo paciente", "Nuevo turno".
- **Acciones:** abrir turno, abrir paciente, crear paciente, crear turno.
- **Estados vacíos:**
  - Sin turnos hoy: "No tenés turnos para hoy." + botón "Agendar turno".
  - Sin pacientes: "Todavía no cargaste pacientes. Empezá por el primero." + botón "Nuevo paciente".
- **Errores:** si falla la carga de un bloque, solo ese bloque muestra "No pudimos cargar esta información. Reintentar."

## `/pacientes` — Listado de pacientes

- **Propósito:** encontrar y abrir pacientes; dar de alta; archivar.
- **Roles:** admin, nutricionista; administrativo ve solo datos administrativos (sin columnas clínicas).
- **INGRESO:** buscador (nombre, apellido o DNI; mínimo 2 caracteres), filtro de estado (`activo` por defecto, `seguimiento`, `alta`, `inactivo`, `archivado`), filtro de profesional.
- **SISTEMA:** edad (`edad_en_fecha` a hoy), primera consulta, última consulta, próximo turno; aviso de **posibles duplicados** (mismo nombre + fecha de nacimiento, o mismo DNI).
- **VISTA:** tabla paginada (25 por página): Paciente · Edad · Estado · Última consulta · Próximo turno · acciones. En celular, tarjetas.
- **Acciones:** Nuevo paciente · Abrir ficha · Editar datos administrativos · Archivar (confirmación: "¿Archivar a Paciente Demo? No se borra nada: podés restaurarlo cuando quieras desde el filtro Archivados.") · Restaurar.
- **Estados vacíos:**
  - Sin pacientes: "Todavía no hay pacientes. Tocá «Nuevo paciente» para cargar el primero."
  - Búsqueda sin resultados: "No encontramos pacientes con «Demo». Revisá cómo está escrito o probá con el DNI."
  - Filtro archivados vacío: "No hay pacientes archivados."
- **Mensajes:** toast "Paciente archivado." con botón "Deshacer" (10 s). Aviso de duplicado (no bloquea, nunca fusiona): "Puede que ya exista: Paciente Demo, nacida el 01/01/1990. ¿Es la misma persona?" con "Abrir la existente" / "Es otra persona, continuar".

## `/pacientes/nuevo` — Alta de paciente

- **Propósito:** crear la historia longitudinal única del paciente.
- **Roles:** admin, nutricionista, administrativo.
- **INGRESO:**
  | Campo | Tipo / unidad | Validación |
  |---|---|---|
  | Nombre | texto | bloquea: obligatorio, 1–80 caracteres |
  | Apellido | texto | bloquea: obligatorio, 1–80 |
  | Fecha de nacimiento | fecha DD/MM/AAAA | bloquea: obligatoria, no futura; avisa si edad > 110 |
  | DNI | texto numérico | opcional; bloquea si no son 7–8 dígitos; aviso de duplicados en T2.2 |
  | Teléfono | texto | opcional (igual que `patients.phone` en el diccionario) — **a validar**: el PDF lo pide en el alta; ¿obligatorio u opcional? |
  | Correo | email | opcional; formato email |
  | Localidad | texto | opcional |
  | Domicilio | texto | opcional |
  | Ocupación | texto | opcional |
  | Obra social | texto | opcional (+ nº de afiliado opcional) |
  | Contacto de emergencia | nombre + teléfono | opcional |
  | Profesional responsable | selector | bloquea: obligatorio (por defecto, la usuaria actual si es nutricionista) |
  | Estado | `activo` / `seguimiento` / `alta` / `inactivo` | por defecto `activo` |
- **SISTEMA:** UUID, edad calculada (`edad_en_fecha`), fecha de alta, organización, autor.
- **Acciones:** Guardar y abrir ficha · Cancelar.
- **Errores:** inline bajo cada campo ("Falta el apellido.", "La fecha de nacimiento no puede ser futura."). Resumen arriba si hay más de uno: "Revisá 2 campos marcados en rojo."
- **Mensajes:** toast "Paciente creado." y redirección a la ficha.

## `/pacientes/:id/ficha` — Ficha clínica y anamnesis

- **Propósito:** historia clínica, antecedentes, anamnesis y criterio profesional.
- **Roles:** admin, nutricionista.
- **Estructura:** secciones plegables con índice lateral; cada sección se guarda por separado (botón "Guardar sección") para no perder trabajo.

**INGRESO por sección**

| Sección | Campos | Validación |
|---|---|---|
| Identificación | datos de alta (editables), sexo cuando sea clínicamente pertinente (`femenino` / `masculino` / `no corresponde`) | igual que alta |
| Motivo | motivo de consulta, derivación (de quién), expectativas, objetivo del paciente, contexto familiar/laboral | texto libre, opcional |
| Antecedentes | patologías: cardiovasculares, diabetes, dislipidemia, HTA, tiroides, celiaquía, digestivas, hepáticas, renales, autoinmunes, otras (casilla + detalle + fecha diagnóstico opcional); cirugías; internaciones; antecedentes familiares/genéticos (parentesco + condición); alergias; intolerancias | estructurado + texto libre |
| Medicación | lista: nombre, dosis, frecuencia, indicación, inicio, fin, observaciones | nombre obligatorio; fin ≥ inicio |
| Suplementos | igual que medicación | igual |
| Anamnesis alimentaria | nº y horario de comidas; desayuno, almuerzo, merienda, cena, colaciones; frutas, verduras, carnes, lácteos, cereales, legumbres; bebidas; hidratación; alcohol; preferencias; rechazos; restricciones; comidas fuera del hogar; organización; barreras; registro de 24 h opcional; texto libre amplio | texto libre (el diccionario no define escalas ni unidades; si la profesional las define, pasan a columnas numéricas por migración) |
| Actividad y hábitos | deporte, posición, frecuencia, duración, intensidad, horarios, competencias; sueño, descanso, estrés, tabaquismo | texto libre (escalas y unidades a validar con la profesional; hoy `dietary_assessments` las guarda como texto) |
| Criterio profesional | diagnóstico nutricional, prioridades, estrategia, objetivos, observaciones | texto libre, solo INGRESO |

- **SISTEMA:** edad, fecha de primera y última consulta, accesos a consultas; medicación/suplementos vigentes vs. históricos (con fin = histórico). **No** infiere diagnósticos ni prescribe.
- **VISTA:** encabezado de paciente; índice de secciones con indicador "sin completar"; medicación en tabla "Vigente" + "Historial".
- **Acciones:** Guardar sección · Agregar medicación/suplemento · **Cambiar dosis** (cierra el registro anterior con fecha fin y crea uno nuevo; nunca sobrescribe) · Suspender (pone fecha fin) · Archivar paciente / Restaurar.
- **Estados vacíos:**
  - Sección sin datos: "Todavía no completaste esta sección." (no bloquea nada).
  - Sin medicación: "Sin medicación registrada. Si toma alguna, agregala con «Agregar medicación»."
- **Errores:** "No se pudo guardar la sección Antecedentes. Tus cambios siguen en pantalla; probá de nuevo."

## `/pacientes/:id/consultas` — Consultas

- **Propósito:** registrar primera consulta y controles; ver historial.
- **Roles:** admin, nutricionista.
- **VISTA (listado):** historial cronológico (más reciente arriba): fecha · tipo · estado (`borrador` / `finalizada`) · peso · IMC · resumen. Botón "Nueva consulta".
- **Estado vacío:** "Este paciente todavía no tiene consultas. La primera consulta alimenta automáticamente Evolución y Carnet." + "Nueva consulta".

### `/pacientes/:id/consultas/:consultaId` — Formulario / detalle

**INGRESO · consulta**

| Campo | Tipo | Validación |
|---|---|---|
| Fecha y hora | DD/MM/AAAA HH:MM | bloquea: obligatoria; avisa si es futura |
| Tipo | primera / control / antropometría / combinada / otro (catálogo de `consultations.consultation_type`) | obligatorio; "primera" sugerida si no hay consultas |
| Profesional | selector | obligatorio |
| Motivo, evolución clínica, síntomas, adherencia, dificultades, cambios (hábitos/medicación/actividad), indicaciones, observaciones | texto | opcional |
| Próximo control | fecha | opcional; ≥ fecha de consulta (ofrece "Agendar turno") |

**INGRESO · mediciones**

| Campo | Unidad | Validación |
|---|---|---|
| Peso | kg, 1 decimal | bloquea: > 0; avisa fuera de 2–300 (a validar) |
| Talla | cm, 1 decimal | bloquea: > 0; avisa fuera de 40–230 (a validar). **Se sugiere la última talla** como valor editable, rotulado "Sugerida de la consulta del DD/MM/AAAA" |
| Cintura | cm | opcional; > 0 |
| Cadera | cm | opcional; > 0 |
| Presión arterial | mmHg (sistólica / diastólica) | opcional; enteros; sistólica > diastólica |
| Frecuencia cardíaca | lpm | opcional; entero > 0 |

Peso y cintura **nunca** se precargan con valores anteriores; se muestran al costado como referencia ("Anterior: 85,0 kg el 01/03/2026").

**INGRESO · Omron (opcional, bloque plegable)**

| Campo | Unidad | Validación |
|---|---|---|
| Modelo del equipo | selector desde Configuración | obligatorio si se carga Omron. ⚠️ Pendiente profesional (#4): modelo exacto |
| Fecha | DD/MM/AAAA | por defecto la de la consulta |
| Peso asociado | kg | por defecto el peso de la consulta, editable |
| Grasa corporal | % | 0–100 (bloquea fuera) |
| Músculo esquelético | % | 0–100 |
| Nivel de grasa visceral | nivel (número del equipo) | ≥ 0; **no se convierte** a kg ni % |
| Condiciones de medición, observaciones | texto | opcional |

**INGRESO · requerimientos (de Excel Garavaglia externo)**: VCT (kcal/día), proteínas, hidratos, grasas, fibra (g/día), hidratación (texto; unidad a confirmar), peso de referencia para g/kg (kg, explícito, > 0), objetivos (texto). VCT > 0; macros ≥ 0.

**SISTEMA**

| Valor | Fórmula | Condición |
|---|---|---|
| Edad en la fecha de consulta | `edad_en_fecha` | siempre |
| IMC | `imc` | peso y talla > 0. Sin clasificación adulta en menores de 18 |
| ICC | `icc` | solo si hay cadera |
| Índice cintura/talla | `indice_cintura_talla` | **bloqueado** — ⚠️ Pendiente profesional (#6); sin columna hasta su aprobación |
| Masa grasa (estimación Omron) | `omron_masa_grasa_kg` | peso asociado + grasa % |
| Masa libre de grasa (estimación Omron) | `omron_masa_libre_grasa_kg` | idem |
| Masa muscular (estimación Omron) | `omron_masa_muscular_kg` | **solo si el modelo lo permite** — ⚠️ Pendiente profesional (#4) |
| Δ vs. primera y vs. anterior | `delta_abs`, `delta_pct`; para % corporales `delta_pp` | referencia ≠ 0 |
| g/kg por macronutriente | `macro_g_kg` | con peso de referencia explícito |
| % energético | `pct_energetico` | con VCT > 0 |
| Discrepancia | — | si Σ kcal de macros difiere del VCT ingresado: aviso informativo, **no recalcula** |

- **Acciones:** Guardar borrador · **Finalizar consulta** (confirmación: "Al finalizar, la consulta queda cerrada. Si después necesitás cambiar algo, vas a tener que indicar el motivo.") · **Corregir** (solo finalizadas; pide motivo obligatorio, mínimo 10 caracteres; queda en auditoría) · Adjuntar documento · Agendar próximo control · Copiar resumen (texto plano al portapapeles; sin envío automático) · Ver objetivos.
- **Estados vacíos:** sin Omron: bloque plegado "Sin datos de bioimpedancia en esta consulta. Agregar Omron."
- **Errores:** "No se puede guardar sin peso." · "La talla tiene que ser mayor que 0." · "La cadera es necesaria para calcular el ICC." (informativo, no bloquea) · si la consulta ya fue finalizada en otra pestaña: "Esta consulta ya fue finalizada. Para cambiarla, usá «Corregir»."
- **Mensajes:** "Borrador guardado." · "Consulta finalizada." · "Corrección guardada. Quedó registrado el motivo."

## `/pacientes/:id/evolucion` — Evolución (y Objetivos)

- **Propósito:** seguimiento longitudinal; lee los mismos registros de consultas (no copias).
- **Roles:** admin, nutricionista.
- **INGRESO:** rango de fechas; consulta de referencia (inicial / anterior / elegida); indicadores a mostrar (diferido: T3.7 muestra todos los que tienen datos).
- **SISTEMA (tarjetas por indicador):** valor inicial · último valor válido **con su fecha** (el último peso puede no ser de la misma fecha que la última cintura) · Δ (`delta_abs`) · Δ% (`delta_pct`, o `delta_pp` para %) · días entre controles (`dias_entre_controles`) · distancia al objetivo (`distancia_objetivo`, sin juicio).
- **VISTA · tabla:** filas por consulta: fecha, peso, talla, IMC, cintura, cadera, ICC, grasa %, músculo %, nivel visceral, masa grasa kg, masa libre kg, observaciones. Columnas opcionales según haya datos. Cada fila enlaza a la consulta original. Faltantes "—".
- **VISTA · gráficos:** líneas con puntos (peso, IMC, cintura, grasa %, músculo %, visceral); masa grasa / libre en gráfico aparte. Objetivo como línea punteada rotulada. No se conectan faltantes. Omron y antropometría **nunca** en la misma serie. Cada gráfico con "Ver como tabla".
- **Objetivos (panel):**
  - INGRESO: indicador, unidad, valor objetivo o rango (mín–máx), fecha de definición, fecha objetivo (opcional), prioridad (alta/media/baja), contexto, estado (`activo` / `cumplido` / `no_cumplido` / `reemplazado` — valores propuestos en `diccionario-datos.md`, a validar; lo elige la profesional), observaciones. Objetivos cualitativos (hábitos, hidratación, rendimiento): texto + estado.
  - SISTEMA: valor inicial y último compatible (misma unidad), `distancia_objetivo` si es numérico, gráfico inicial/actual/objetivo. **El estado no se infiere.** Sin predicción de fechas de logro.
- **Acciones:** filtrar, cambiar referencia, imprimir, exportar resumen PDF, abrir consulta, nuevo objetivo, editar/archivar objetivo.
- **Estados vacíos:**
  - Sin consultas: "Todavía no hay datos para mostrar. Cuando cargues la primera consulta, la vas a ver acá."
  - Una sola consulta: se muestra sola (tarjetas con inicial = último, Δ "—") y la nota "Con el próximo control vas a ver las diferencias."
  - Sin objetivos: "No hay objetivos definidos. Podés agregar uno con «Nuevo objetivo»."
- **Errores:** objetivo con unidad distinta al indicador: "La unidad del objetivo (cm) no coincide con la del indicador (kg)." (bloquea).

## `/pacientes/:id/carnet` — Carnet

- **Propósito:** PDF A4 para entregar al paciente con sus controles.
- **Roles:** admin, nutricionista.
- **INGRESO:** fechas/consultas a incluir (por defecto todas las finalizadas), columnas (fecha, peso, IMC, cintura, grasa %, músculo %, visceral, notas), notas breves por fila.
- **SISTEMA:** recupera primera consulta y controles (no hay base propia de mediciones), muestra unidades y método ("estimación Omron"); `imc`. Registra versión del PDF entregado (snapshot inmutable).
- **VISTA:** vista previa A4 con marca; historial de carnets entregados (fecha, versión, autor).
- **Privacidad:** por defecto **sin** antecedentes, medicación ni diagnóstico. No hay opción para incluirlos sin un paso explícito (a validar si se quiere ofrecer).
- **Acciones:** Vista previa · Generar PDF y guardar versión · Descargar · Ver versiones anteriores.
- **Estado vacío:** "El carnet se arma con las consultas finalizadas. Todavía no hay ninguna."
- **Mensajes:** "Carnet generado y guardado (versión 3)." Error de subida: "No pudimos guardar el PDF. No se registró la entrega; probá de nuevo."

## `/pacientes/:id/antropometria` — Antropometría ISAK

- **Propósito:** cargar proforma ISAK con datos originales, comparar evaluaciones, graficar e informar.
- **Roles:** admin, nutricionista.
- **Estructura (como el prototipo ISAK v4):** tabla comparativa arriba; formulario de la evaluación seleccionada debajo.

**INGRESO · encabezado:** fecha (DD/MM/AAAA, obligatoria), nº de evaluación (sugerido, editable), sujeto nº, medidor, anotador, deporte/posición, actividad A–E, menstruación (solo si corresponde), equipamiento, calibración (opcional), observaciones.

**INGRESO · mediciones** (cada sitio: medición 1, 2, 3 opcional, **valor final elegido**, procedimiento). ⚠️ Pendiente profesional (#3): proforma ISAK completa y tolerancias; el set exacto se cierra antes de terminar T4.2.

| Grupo | Sitios | Unidad | Validación |
|---|---|---|---|
| Básicas | peso, talla, talla sentada (si corresponde) | kg, cm | > 0 |
| Pliegues | tríceps, subescapular, bíceps, cresta ilíaca, supraespinal, abdominal, muslo anterior, pantorrilla medial | mm | > 0; avisa fuera de 2–80 (a validar) |
| Perímetros | brazo relajado, brazo flexionado y contraído, cintura mínima, cadera máxima, pantorrilla máxima, muslo medio (si aplica) | cm | > 0 |
| Diámetros | húmero biepicondilar, fémur biepicondilar (+ los que confirme la proforma) | cm | > 0 |

Media/mediana automática y tolerancias: **desactivadas** hasta validar protocolo (⚠️ Pendiente profesional (#3)). Hasta entonces, la profesional elige el valor final.

**INGRESO · composición avanzada (carga externa):** masa muscular esquelética, adiposa, grasa, libre de grasa, ósea, residual, piel — cada una con valor, unidad, método, versión, fuente, observación. Masa grasa ≠ masa adiposa (campos separados, nunca se suman entre métodos distintos).

**SISTEMA**

| Valor | Fórmula | Condición |
|---|---|---|
| Edad a la fecha | `edad_en_fecha` | |
| IMC | `imc` | |
| ICC | `icc` | con cintura y cadera |
| Σ6 pliegues | `sum6_pliegues` | null ("—") si falta uno de los 6 |
| Σ8 pliegues | `sum8_pliegues` | null si falta uno de los 8 |
| Perímetro corregido | `perimetro_corregido` | solo cuando un método aprobado lo requiera |
| Δ / Δ% vs inicial, anterior o elegida | `delta_abs`, `delta_pct`; para composición en % (masa grasa %, etc.) `delta_pp`, nunca `delta_pct` | misma unidad y método |
| Métodos avanzados (Poortmans, masa adiposa 2, Lee, multicompartimental) | **bloqueados** (`poortmans_mme`, `masa_adiposa_2`, `lee_2000_mm`, `multicompartimental`) | ⚠️ Pendiente profesional (#1, #2, #8). Se muestran como "Método no aprobado" y no se ejecutan |

- **VISTA:** tabla comparativa (filas: mediciones, IMC, ICC, Σ6, Σ8, composición + método; columnas: evaluaciones fechadas, 4 visibles + scroll horizontal; primera columna fija). Gráficos: líneas Σ6 y Σ8 independientes; barras agrupadas de los 8 pliegues (hasta 4 evaluaciones); perímetros seleccionables; peso/ICC; masas por método. Barras apiladas solo con modelo completo.
- **Acciones:** Nueva evaluación · Editar (desde el encabezado de columna) · Guardar borrador · Finalizar (RPC `finalizar_antropometria`; después la evaluación queda en solo lectura) · Corregir con motivo (mínimo 10 caracteres; queda en auditoría) · Cambiar referencia · Generar informe A4 (encabezado configurable: Lic. Roberta Dagnino, M.P. 2313, ISAK 1, @nutrifree_; sin somatotipo por defecto) · Ver versiones de informes.
- **Estados vacíos:**
  - Sin evaluaciones: "Todavía no hay evaluaciones antropométricas. Cargá la primera con «Nueva evaluación»."
  - Gráfico de pliegues con < 2 evaluaciones: "Necesitás al menos dos evaluaciones para comparar."
- **Errores:** "Falta el pliegue bíceps: la Σ8 no se calcula." (informativo) · método no aprobado: "Este método todavía no está aprobado. Podés cargar el resultado como dato externo."

## `/pacientes/:id/estudios` — Estudios de laboratorio

- **Propósito:** cargar estudios con su archivo original y seguir analitos en el tiempo.
- **Roles:** admin, nutricionista.

**INGRESO · estudio:** fecha de extracción (obligatoria), fecha de informe, laboratorio, tipo, profesional solicitante, archivo original (PDF/JPG/PNG, máx. ⚠️ a definir, ej. 10 MB), observaciones.

**INGRESO · resultado (filas):**

| Campo | Validación |
|---|---|
| Analito | selector del catálogo (glucemia, insulina, HbA1c, perfil lipídico, hepatograma, renal, ionograma, hemograma, hierro, tiroides, vitaminas, minerales, PCR, VSG, celiaquía…) o "Otro analito" personalizado |
| Valor | numérico **o** cualitativo (positivo/negativo/texto); no ambos |
| Operador | `=` / `<` / `>` |
| Unidad | obligatoria si es numérico; sugerida del catálogo |
| Límite inferior / superior y texto de referencia | opcionales, como figura en el informe |
| Método analítico, observaciones | opcionales |

- **SISTEMA:** agrupación por analito; detección de unidades distintas (no se mezclan en el gráfico). Derivados `no_hdl` y `homa_ir_mgdl` / `homa_ir_mmol`: **bloqueados** — ⚠️ Pendiente profesional (#6). Nunca diagnostica ni reemplaza el valor original.
- **VISTA:** tabla analito × fechas; gráfico individual por analito (valor, unidad, banda de referencia si es comparable, laboratorio); cualitativos solo en tabla. Valor fuera de referencia: ícono + texto "Fuera de referencia del laboratorio" (no solo color).
- **Acciones:** Nuevo estudio · Ver archivo original · Corregir con motivo (mínimo 10 caracteres) · Archivar · Exportar (PDF comparativo).
- **Estados vacíos:** "No hay estudios cargados. Podés subir el PDF del laboratorio y cargar los valores que te interesen seguir."
- **Errores:** "Este analito ya tiene datos en mg/dL. Para graficarlo junto, cargalo en la misma unidad." (avisa) · archivo inválido: "Solo se aceptan PDF, JPG o PNG de hasta 10 MB."

## `/pacientes/:id/planes` — Planes alimentarios

- **Propósito:** registrar y versionar planes elaborados externamente (Excel Garavaglia). Sin cálculo ni IA.
- **Roles:** admin, nutricionista.
- **INGRESO:** consulta asociada (selector), título, fecha, objetivo, VCT y macros opcionales (precargados **como sugerencia** desde la consulta, editables), distribución de intercambios (texto o archivo), indicaciones, guía alimentaria final, menú complementario (lunes a domingo, almuerzo y cena, sin gramajes ni calorías visibles), PDF externo.
- **SISTEMA:** versiones, fechas de creación y entrega, estado `borrador → pendiente_revision → aprobado → entregado → reemplazado | archivado`.
- **VISTA:** historial por paciente con estado (chip con texto); vista previa; descarga.
- **Acciones:** Nuevo plan · Guardar borrador · Enviar a revisión · Aprobar · **Marcar entregado** (confirmación: "Una vez entregado, este PDF no se puede modificar. Si hay que cambiar algo, vas a crear una nueva versión.") · Duplicar como nuevo borrador · Archivar · Descargar.
- **Estados vacíos:** "Este paciente todavía no tiene planes. Creá uno y adjuntá el PDF que armaste en tu Excel."
- **Errores:** intentar editar un entregado: botón deshabilitado con explicación "Entregado el DD/MM/AAAA. Duplicalo para hacer cambios."

## `/pacientes/:id/intercambios` — Intercambios (opcional)

- **Solo si Roberta quiere conservar el nombre del prototipo** (decisión a validar). Si no, se elimina y la distribución queda dentro de Planes.
- **Propósito:** registro de la distribución de intercambios calculada fuera + acceso al plan. **No es calculadora.**
- **INGRESO:** fecha, distribución (texto o archivo), plan asociado.
- **VISTA/Acciones:** listado, abrir plan asociado. No duplica datos de Planes.
- **Estado vacío:** "No hay distribuciones registradas. Se cargan junto con el plan."

## `/pacientes/:id/documentos` — Documentos del paciente

- **Propósito:** archivo privado de documentos del paciente.
- **Roles:** admin, nutricionista.
- **INGRESO:** archivo, tipo (`document_type`: adjunto de consulta, estudio, derivación, plan, intercambios, carnet, informe, menú, otro), título, fecha, consulta o estudio asociado, observaciones.
- **SISTEMA:** UUID, ruta privada, tamaño, MIME, autor, versión. URLs firmadas de corta duración.
- **VISTA:** listado con filtros (tipo, fecha), vista previa, historial de versiones.
- **Acciones:** Subir · Vista previa · Descargar · Subir nueva versión · Archivar.
- **Estado vacío:** "No hay documentos. Podés subir estudios, derivaciones u otros archivos del paciente."
- **Errores:** tipo/tamaño no permitido ("Este tipo de archivo no está permitido. Usá PDF, JPG o PNG."); enlace vencido ("El enlace venció por seguridad. Volvé a abrir el documento.").

## `/calendario` — Agenda

- **Propósito:** gestionar turnos.
- **Roles:** admin, nutricionista, administrativo (sin ver datos clínicos del paciente).
- **INGRESO:** paciente (buscador), profesional, inicio (fecha + hora), fin (precargado según duración configurada), tipo (primera, control, antropometría, combinada, otro), estado, notas (no clínicas).
- **SISTEMA:** duración; **detección de superposición** (propuesta: la base la rechaza; si bloquea o solo avisa es pregunta abierta en `plan/pendientes-profesional.md`); próximos turnos.
- **VISTA:** día / semana / mes (semana por defecto en escritorio, día en celular).
- **Acciones:** Crear · Confirmar · Reprogramar · Cancelar (pide confirmación) · Marcar realizado / ausente · Copiar texto de confirmación (sin envío automático; ej. "Hola, te confirmo el turno del 15/03/2026 a las 10:00 h.").
- **Estado vacío:** "No hay turnos en esta semana. Hacé clic en un horario libre para agendar."
- **Errores:** superposición: "Ese horario se superpone con otro turno (10:00 a 10:45 h). Elegí otro horario." · fin ≤ inicio: "La hora de fin tiene que ser posterior al inicio."

## `/planes-base` — Planes base

- **Roles:** admin, nutricionista.
- **INGRESO:** nombre, objetivo, VCT opcional (kcal), categoría, preferencias, restricciones, documento, etiquetas.
- **SISTEMA:** búsqueda, filtros, versiones.
- **Acciones:** Nuevo · Editar · Duplicar como borrador para un paciente · Archivar. **Nunca** se asigna por IMC.
- **Estado vacío:** "Todavía no guardaste planes base. Sirven como punto de partida para personalizar."

## `/menus` — Menús

- **Roles:** admin, nutricionista.
- **INGRESO:** nombre, categoría, grilla lunes–domingo × tipo de comida (preparación, ingredientes, notas), etiquetas, opción "menú complementario (sin cantidades)".
- **SISTEMA:** armado de semana, PDF.
- **Acciones:** Nuevo · Editar grilla · Duplicar · Vista de impresión / PDF · Archivar.
- **Estado vacío:** "No hay menús. Armá uno semanal y reutilizalo con distintos pacientes."

## `/recetas` — Recetas

- **Roles:** admin, nutricionista.
- **INGRESO:** nombre, ingredientes (cantidad + unidad: g, ml, unidad, cda, cdta, taza), rendimiento, porciones, procedimiento, conservación, alérgenos, restricciones, fotos opcionales, datos nutricionales **validados** (opcionales; con fuente), tipo (clínica / producción comercial).
- **SISTEMA:** búsqueda; escalado de cantidades opcional (no inventa composición nutricional; si escala, los datos nutricionales se marcan "no recalculados").
- **Acciones:** Nueva · Editar · Escalar porciones · Duplicar · Archivar.
- **Estado vacío:** "Todavía no hay recetas. Cargá la primera con sus ingredientes y procedimiento."

## `/biblioteca` — Biblioteca

- **Roles:** admin, nutricionista.
- **INGRESO:** título, autor, año, categoría (clínica, deporte, antropometría, celiaquía, diabetes, lípidos, cardiovascular, suplementación, educación, recetas, guías), etiquetas, descripción, referencia, archivo.
- **SISTEMA:** índice de metadatos y filtros.
- **Acciones:** Subir recurso · Filtrar · Descargar · Archivar.
- **Privacidad:** al subir, casilla obligatoria "Confirmo que este archivo no contiene datos de pacientes o que fueron eliminados y tengo autorización." Respetar licencias.
- **Estado vacío:** "La biblioteca está vacía. Guardá acá guías, papers y material educativo."

## `/configuracion` — Configuración

- **Roles:** admin (todo); nutricionista (sus datos profesionales y preferencias).
- **Secciones e INGRESO:**
  - Datos profesionales: nombre, matrícula (ej. M.P.), certificación ISAK, redes (ej. @nutrifree_), firma (imagen).
  - Marca: logo original — ⚠️ Pendiente profesional (#7).
  - Horarios de atención y duración de turnos por tipo (min).
  - Preferencias de unidades (por defecto kg, cm, mm).
  - Equipos: modelos Omron disponibles y si su % de músculo es compatible con `omron_masa_muscular_kg` (`organizations.bioimpedance_devices`, solo `admin`) — ⚠️ Pendiente profesional (#4).
  - Miembros y roles (solo admin): invitar por correo, cambiar rol, desactivar.
  - Catálogo de métodos de cálculo (T5.1): estado `pendiente / validacion / aprobado / obsoleto`; **aprobar solo admin**, con confirmación y registro de quién y cuándo.
- **SISTEMA:** aplica la configuración a vistas e informes.
- **Errores:** "No tenés permiso para cambiar esto. Pedíselo a la administradora."

### `/configuracion/auditoria` — Auditoría y respaldo

- **Roles:** admin.
- **VISTA:** registro de acciones (fecha, usuaria, acción, tabla, motivo de corrección) **sin contenido clínico**; estado del último respaldo y procedimiento de recuperación (enlace a documentación).
- **Acciones:** filtrar, exportación autorizada de la historia clínica de un paciente (confirmación + queda auditada).
- **Estado vacío:** "Todavía no hay acciones registradas."

### `/configuracion/importar` — Importar del prototipo

- **Roles:** admin. Solo en producción para datos reales; en desarrollo, solo datos sintéticos.
- **Flujo (4 pasos):** 1) Subir JSON exportado · 2) Validación (errores por fila) · 3) Vista previa con posibles duplicados · 4) Confirmar.
- **Mensajes:** "Se importaron 12 pacientes. 2 filas tienen errores: descargá el detalle." Nunca importa parcialmente sin avisar.

---

## Pendientes y decisiones de esta matriz

| Tema | Dónde impacta | Estado |
|---|---|---|
| Logo y tipografía originales | login, sidebar, PDFs | ⚠️ Pendiente profesional (#7) |
| Proforma ISAK completa + tolerancias | antropometría | ⚠️ Pendiente profesional (#3) |
| Modelo Omron | consultas, evolución, configuración | ⚠️ Pendiente profesional (#4) |
| Poortmans, masa adiposa 2, Lee | antropometría | ⚠️ Pendiente profesional (#1, #2) |
| Modelo multicompartimental | antropometría | ⚠️ Pendiente profesional (#8) |
| Referencias pediátricas | evolución, antropometría | ⚠️ Pendiente profesional (#5) |
| HOMA-IR, no HDL, cintura/talla, campos opcionales | estudios (HOMA-IR, no HDL), consultas (cintura/talla) | ⚠️ Pendiente profesional (#6) |
| Landing pública | fuera de la app | Decisión abierta |
| Rol administrativa | listados, calendario | Decisión abierta |
| Ruta de Objetivos (panel en Evolución) | evolución | A validar |
| Conservar "Intercambios" | planes | A validar |
| Teléfono obligatorio en alta | alta | A validar |
| Rangos de plausibilidad ("avisa") | todos los formularios numéricos | A validar |
| Tamaño máximo de archivos | estudios, documentos | A definir (propuesta 10 MB; ver Preguntas abiertas de Fase 0) |
| Estados de objetivos | evolución | A validar (propuesta del diccionario) |
| Superposición de turnos: bloquea o avisa | calendario | A validar |
