# Fase 2 — Pacientes y ficha clínica

## T2.1 — Tabla `patients` y alta de paciente
- Migración: UUID, nombre, apellido, fecha nacimiento, DNI opcional, teléfono, correo, localidad, domicilio, ocupación, obra social, contacto de emergencia, profesional responsable, estado (`activo|seguimiento|alta|inactivo|archivado`), `archived_at`.
- En esa migración, agregar las FKs compuestas de `patient_assignments` y `audit_logs` a `patients (organization_id, id)`.
- Formulario de alta con Zod; edad calculada.
- **Acepta:** alta sin DNI funciona; DNI/nombre nunca son clave primaria.

## T2.2 — Listado de pacientes
- Búsqueda por nombre/apellido/DNI, filtro por estado y profesional, paginación.
- Columnas SISTEMA: edad, primera/última consulta, próximo turno (vista SQL). Las fechas permanecen vacías hasta conectar consultas en T3.2 y agenda en T8.1.
- Acciones: abrir ficha, editar administrativos, archivar (sin borrar historia).
- Aviso de **posibles duplicados** (nombre+fecha nacimiento / DNI) sin fusionar.
- **Acepta:** archivar oculta del listado activo pero conserva todo.

## T2.3 — Contexto de paciente
- Encabezado fijo: paciente, edad, estado, última consulta.
- Rutas `/pacientes/:id/*`; al cambiar de paciente se limpian formularios y caché clínica.
- No se puede guardar nada clínico sin paciente válido.

## T2.4 — Ficha: identificación, motivo y antecedentes
- Tablas `clinical_histories`, `patient_conditions` (estructurado + texto libre: cardiovasculares, diabetes, dislipidemia, HTA, tiroides, celiaquía, digestivas, hepáticas, renales, autoinmunes, otras), `family_histories`, cirugías, internaciones, alergias, intolerancias.
- Motivo, derivación, expectativas, objetivo del paciente, contexto familiar/laboral.

## T2.5 — Medicación y suplementos con historial
- `medications`, `supplements`: nombre, dosis, frecuencia, indicación, inicio, fin, observaciones.
- Cambios = nuevo registro / cierre del anterior, nunca sobrescribir.

## T2.6 — Anamnesis alimentaria, actividad y hábitos
- `dietary_assessments`: comidas y horarios, grupos de alimentos, hidratación, alcohol, preferencias, rechazos, restricciones, comidas fuera, barreras, registro 24 h opcional, texto libre.
- Actividad: deporte, posición, frecuencia, duración, intensidad, competencias, sueño, estrés, tabaquismo.

## T2.7 — Criterio profesional
- Diagnóstico nutricional, prioridades, estrategia, objetivos y observaciones (solo INGRESO).
- **No** inferir diagnósticos ni prescribir automáticamente.

**Criterio de cierre:** E2E alta → ficha completa → archivar → restaurar; test RLS de las tablas nuevas.
