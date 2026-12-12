import { delta_abs, delta_pct, delta_pp } from "@nutrifree/ui";
import type { ClinicalMagnitude } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { sites } from "./sites";

type Assessment = Tables<"anthropometry_assessments">;
type Measurement = Tables<"anthropometry_measurements">;
type Result = Tables<"anthropometry_results">;

export const resultLabels: Record<string, string> = {
  masa_muscular_esqueletica: "Masa muscular esquelética",
  masa_adiposa: "Masa adiposa",
  masa_grasa: "Masa grasa",
  masa_libre_grasa: "Masa libre de grasa",
  masa_osea: "Masa ósea",
  masa_residual: "Masa residual",
  masa_piel: "Masa de la piel",
  perimetro_corregido: "Perímetro corregido",
};

export type ComparisonRow = {
  id: string;
  label: string;
  unit: string;
  magnitude: ClinicalMagnitude;
  /** Los valores de dos métodos distintos nunca comparten fila. */
  method: string | null;
  values: Map<string, number | null>;
};

export type Reference =
  { mode: "inicial" } | { mode: "anterior" } | { mode: "elegida"; id: string };

const magnitudeByGroup = {
  basica: "peso",
  pliegue: "pliegue",
  perimetro: "perimetro",
  diametro: "perimetro",
} as const;

/** Evaluaciones en orden cronológico (la más antigua primero). */
export function chronological(assessments: readonly Assessment[]) {
  return [...assessments].sort(
    (a, b) =>
      a.assessed_on.localeCompare(b.assessed_on) ||
      a.created_at.localeCompare(b.created_at),
  );
}

export function buildRows(
  assessments: readonly Assessment[],
  measurements: readonly Measurement[],
  results: readonly Result[],
): ComparisonRow[] {
  const rows: ComparisonRow[] = [];
  const add = (row: Omit<ComparisonRow, "values">) => {
    const values = new Map<string, number | null>();
    rows.push({ ...row, values });
    return values;
  };

  for (const site of sites) {
    const values = add({
      id: site.site,
      label: site.label,
      unit: site.unit,
      magnitude:
        site.site === "peso"
          ? "peso"
          : site.group === "basica"
            ? "talla"
            : magnitudeByGroup[site.group],
      method: null,
    });
    for (const assessment of assessments)
      values.set(
        assessment.id,
        measurements.find(
          (entry) =>
            entry.assessment_id === assessment.id && entry.site === site.site,
        )?.final_value ?? null,
      );
  }

  const derived = [
    ["imc", "IMC", "kg/m²", "imc", "bmi"],
    ["icc", "ICC (cintura/cadera)", "", "icc", "waist_hip_ratio"],
    ["sum6", "Σ6 pliegues", "mm", "pliegue", "sum_6_skinfolds_mm"],
    ["sum8", "Σ8 pliegues", "mm", "pliegue", "sum_8_skinfolds_mm"],
  ] as const;
  for (const [id, label, unit, magnitude, column] of derived) {
    const values = add({ id, label, unit, magnitude, method: null });
    for (const assessment of assessments)
      values.set(assessment.id, assessment[column]);
  }

  const series = new Map<string, ComparisonRow>();
  for (const result of results) {
    const method = `${result.method_name ?? result.calculation_method_id} v${result.method_version}`;
    const id = `${result.result_type}|${result.origin}|${method}|${result.unit}`;
    let row = series.get(id);
    if (!row) {
      row = {
        id,
        label: `${resultLabels[result.result_type] ?? result.result_type} · ${method}`,
        unit: result.unit,
        magnitude: "composicionKg",
        method,
        values: new Map(),
      };
      series.set(id, row);
    }
    row.values.set(result.assessment_id, result.value);
  }
  rows.push(...series.values());

  return rows.filter((row) =>
    [...row.values.values()].some((value) => value !== null),
  );
}

export type CellDelta = { abs: number | null; pct: number | null; pp: boolean };

/** Δ de una celda contra la referencia elegida; null si no hay con qué comparar. */
export function cellDelta(
  row: ComparisonRow,
  ordered: readonly Assessment[],
  index: number,
  reference: Reference,
): CellDelta | null {
  const current = ordered[index];
  const value = row.values.get(current.id) ?? null;
  if (value === null) return null;
  const withValue = (candidate: Assessment) =>
    (row.values.get(candidate.id) ?? null) !== null;
  let base: Assessment | undefined;
  if (reference.mode === "inicial") base = ordered.find(withValue);
  else if (reference.mode === "anterior")
    base = ordered.slice(0, index).reverse().find(withValue);
  else base = ordered.find((entry) => entry.id === reference.id);
  if (!base || base.id === current.id) return null;
  const baseValue = row.values.get(base.id) ?? null;
  if (baseValue === null) return null;

  const series = (amount: number) => ({
    value: amount,
    unit: row.unit,
    indicator: row.id,
    methodId: row.method ?? "directo",
    version: "v1",
  });
  const percent = row.unit === "%";
  const abs = (percent ? delta_pp : delta_abs)(
    series(value),
    series(baseValue),
  );
  const pct = percent
    ? null
    : delta_pct(series(value), series(baseValue)).value;
  return { abs: abs.value, pct, pp: percent };
}
