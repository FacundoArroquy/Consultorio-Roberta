# Fase 8 — Calendario, recursos reutilizables y configuración

## T8.1 — Calendario
- `appointments`: paciente, profesional, inicio/fin, tipo (primera, control, antropometría, combinada, otro), estado, notas.
- Vistas día/semana/mes; crear, confirmar, reprogramar, cancelar, marcar realizado/ausente.
- Detección de superposición (constraint de exclusión en Postgres). Texto de confirmación copiable, sin envío automático.

## T8.2 — Dashboard `/inicio`
- Turnos de hoy y próximos, pacientes activos por estado, altas del mes, consultas realizadas, planes pendientes, pacientes recientes. Sin promediar peso/IMC entre pacientes.

## T8.3 — Planes base
- `meal_templates`: nombre, objetivo, VCT opcional, categoría, preferencias, restricciones, documento, etiquetas. Búsqueda, versiones, duplicar como borrador personalizado. Nunca asignar por IMC.

## T8.4 — Menús
- `weekly_menus`: grilla lunes–domingo, tipo de comida, preparación, ingredientes, notas, etiquetas. Vista de impresión/PDF; menú complementario sin cantidades visibles.

## T8.5 — Recetas
- `recipes`: ingredientes, cantidades, unidad, rendimiento, porciones, procedimiento, conservación, alérgenos, restricciones, fotos, datos nutricionales validados. Escalado opcional, sin inventar composición.

## T8.6 — Biblioteca
- `library_resources`: título, autor, año, categoría (clínica, deporte, antropometría, celiaquía, diabetes, lípidos, cardiovascular, suplementación, educación, recetas, guías), etiquetas, referencia, archivo. Filtros.
- Regla: un documento de paciente no pasa a plantilla general sin anonimizar.

## T8.7 — Configuración
- Datos profesionales, matrícula, logo original, horarios, duración de turnos, preferencias de unidades, miembros y roles, catálogo de métodos (T5.1). Se aplica a vistas e informes.
