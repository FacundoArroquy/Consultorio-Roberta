import type { Tables } from "@nutrifree/types";

type Study = Tables<"laboratory_studies">;
type Result = Tables<"laboratory_results">;
type Analyte = Tables<"laboratory_analytes">;

export type Cell = {
  text: string;
  outOfRange: boolean;
};

export type TableRow = {
  analyte: Analyte;
  cells: Map<string, Cell>;
  units: string[];
};

const number = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 20 });

/** El valor se muestra como se cargó: sin redondear. */
export function showNumber(value: number) {
  return number.format(value);
}

export function resultText(result: Result) {
  if (result.qualitative_value !== null) return result.qualitative_value;
  const value = `${result.comparator ?? ""}${showNumber(result.numeric_value ?? 0)}`;
  return result.unit ? `${value} ${result.unit}` : value;
}

/** Fuera de la referencia informada. Un valor con < o > no es exacto, así que no se marca. */
export function isOutOfRange(result: Result) {
  const value = result.numeric_value;
  if (value === null || result.comparator) return false;
  return (
    (result.reference_low !== null && value < result.reference_low) ||
    (result.reference_high !== null && value > result.reference_high)
  );
}

/** Estudios con resultados, del más antiguo al más reciente. */
export function studyColumns(
  studies: readonly Study[],
  results: readonly Result[],
) {
  const withResults = new Set(results.map((entry) => entry.study_id));
  return studies
    .filter((study) => withResults.has(study.id))
    .sort(
      (a, b) =>
        a.extracted_on.localeCompare(b.extracted_on) ||
        a.created_at.localeCompare(b.created_at),
    );
}

export function buildTable(
  analytes: readonly Analyte[],
  results: readonly Result[],
): TableRow[] {
  return analytes.flatMap((analyte) => {
    const own = results.filter((entry) => entry.analyte_id === analyte.id);
    if (!own.length) return [];
    return [
      {
        analyte,
        cells: new Map(
          own.map((entry) => [
            entry.study_id,
            { text: resultText(entry), outOfRange: isOutOfRange(entry) },
          ]),
        ),
        units: [
          ...new Set(own.flatMap((entry) => (entry.unit ? [entry.unit] : []))),
        ],
      },
    ];
  });
}

export type SeriesPoint = {
  key: string;
  date: string;
  value: number;
  comparator: "<" | ">" | null;
  laboratory: string | null;
  low: number | null;
  high: number | null;
  outOfRange: boolean;
};

export type Series = {
  unit: string;
  points: SeriesPoint[];
  /** Resultados en otra unidad: no se mezclan en el gráfico. */
  excluded: number;
  /** Banda de referencia, solo si es la misma en todos los puntos. */
  band: { low: number | null; high: number | null } | null;
  bandChanged: boolean;
};

/** Serie graficable de un analito numérico, con la unidad del resultado más reciente. */
export function buildSeries(
  analyte: Analyte,
  studies: readonly Study[],
  results: readonly Result[],
): Series | null {
  if (analyte.result_kind !== "numerico") return null;
  const byStudy = new Map(studies.map((study) => [study.id, study]));
  const own = results
    .filter(
      (entry) =>
        entry.analyte_id === analyte.id &&
        entry.numeric_value !== null &&
        entry.unit &&
        byStudy.has(entry.study_id),
    )
    .map((entry) => ({ entry, study: byStudy.get(entry.study_id) as Study }))
    .sort((a, b) => a.study.extracted_on.localeCompare(b.study.extracted_on));
  const latest = own.at(-1);
  if (!latest) return null;
  const unit = latest.entry.unit as string;
  const same = own.filter(({ entry }) => entry.unit === unit);
  const points = same.map(({ entry, study }) => ({
    key: entry.id,
    date: study.extracted_on,
    value: entry.numeric_value as number,
    comparator: entry.comparator as "<" | ">" | null,
    laboratory: study.laboratory_name,
    low: entry.reference_low,
    high: entry.reference_high,
    outOfRange: isOutOfRange(entry),
  }));
  const first = points[0];
  const identical = points.every(
    (point) => point.low === first.low && point.high === first.high,
  );
  const hasBand = first.low !== null || first.high !== null;
  return {
    unit,
    points,
    excluded: own.length - same.length,
    band: identical && hasBand ? { low: first.low, high: first.high } : null,
    bandChanged: !identical,
  };
}
