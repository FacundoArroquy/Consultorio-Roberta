# Fase 7 — Planes alimentarios y documentos

Metodología: los requerimientos e intercambios se calculan en el **Excel Garavaglia externo**. No se integra motor Garavaglia ni IA.

## T7.1 — Documentos del paciente (Storage privado)
- Bucket privado `patient-files`, rutas `{organization_id}/{patient_id}/{document_id}.{ext}` (solo IDs; ver `docs/permisos.md` §5); políticas de Storage atadas a RLS.
- `documents`: tipo, título, fecha, consulta/estudio asociado, observaciones, ruta, tamaño, MIME, autor, versión.
- Validar tamaño y tipo. URLs firmadas de corta duración. Vista previa, descarga, histórico.

## T7.2 — Planes y versiones
- `nutrition_plans` + `nutrition_plan_versions`: paciente, consulta, título, fecha, objetivo, VCT y macros opcionales (sugeridos desde la consulta), distribución de intercambios (texto o archivo), indicaciones, guía alimentaria, menú complementario, PDF externo.
- Estados: `borrador → pendiente_revision → aprobado → entregado → reemplazado | archivado`.

## T7.3 — Vista Planes del paciente
- Historial, vista previa, descarga, duplicar como nuevo borrador, aprobar, marcar entregado (RPC). Un PDF entregado nunca se sobrescribe.

## T7.4 — Intercambios
- Si se conserva el nombre: registro de distribución externa + acceso al plan. No calculadora, no duplica datos de Planes.

## T7.5 — Informes generales
- Generador común de PDF A4 con marca, fecha y profesional: carnet, evolución, antropometría, comparativa de estudios, plan y menú. Selección de datos a compartir. Snapshot inmutable al entregar.
