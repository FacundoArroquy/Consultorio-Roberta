export const actionLabels: Record<string, string> = {
  insert: "Alta",
  update: "Modificación",
  archive: "Archivado",
  restore: "Restauración",
  finalize: "Cierre",
  correct: "Corrección",
  approve_method: "Aprobación de método",
  deliver: "Entrega",
  register_document: "Documento",
  export: "Exportación",
  assign: "Asignación",
  unassign: "Desasignación",
};

export const tableLabels: Record<string, string> = {
  patients: "Paciente",
  consultations: "Consulta",
  body_measurements: "Mediciones",
  appointments: "Turno",
  nutrition_plan_versions: "Versión de plan",
  documents: "Documento",
  organization_members: "Integrante",
  patient_assignments: "Asignación",
  calculation_methods: "Método de cálculo",
};

export const actionLabel = (action: string) => actionLabels[action] ?? action;
export const tableLabel = (table: string) => tableLabels[table] ?? table;

/** Nombre de archivo sin datos personales: solo la fecha y un identificador corto. */
export function historyFileName(patientId: string, now = new Date()) {
  return `historia-clinica-${patientId.slice(0, 8)}-${now.toISOString().slice(0, 10)}.json`;
}
