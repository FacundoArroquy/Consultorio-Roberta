import { defaultHeader } from "../anthropometry/report-snapshot";
import type { ReportHeader } from "../anthropometry/report-snapshot";

export type { ReportHeader };
export { defaultHeader };

export type ReportType = "evolucion" | "comparativa_estudios";

/** Informe genérico: secciones de tabla con columnas fechadas. Es lo que se guarda como snapshot. */
export type TableReportSnapshot = {
  version: 1;
  report_type: ReportType;
  title: string;
  header: ReportHeader;
  patient_name: string;
  generated_on: string;
  /** Qué se compartió: nombres de las filas incluidas. */
  columns: string[];
  rows: { label: string; cells: string[] }[];
  notes: string[];
};

/** Lee el encabezado configurado de la organización; lo que falte toma el valor por defecto. */
export function headerFromConfig(config: unknown): ReportHeader {
  const source =
    config && typeof config === "object"
      ? (config as Record<string, unknown>)
      : {};
  const pick = (key: keyof ReportHeader) => {
    const value = source[key];
    return typeof value === "string" && value.trim()
      ? value.trim()
      : defaultHeader[key];
  };
  return {
    professional: pick("professional"),
    license: pick("license"),
    certification: pick("certification"),
    social: pick("social"),
  };
}

export function buildTableReport({
  type,
  title,
  header,
  patientName,
  generatedOn,
  columns,
  rows,
  notes,
}: {
  type: ReportType;
  title: string;
  header: ReportHeader;
  patientName: string;
  generatedOn: string;
  columns: string[];
  rows: { id: string; label: string; cells: string[] }[];
  notes: string[];
}): TableReportSnapshot {
  return {
    version: 1,
    report_type: type,
    title,
    header,
    patient_name: patientName,
    generated_on: generatedOn,
    columns,
    rows: rows.map(({ label, cells }) => ({ label, cells })),
    notes,
  };
}
