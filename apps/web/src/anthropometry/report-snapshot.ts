import { formatClinical, formatDate } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { buildRows, chronological } from "./comparison-data";
import { sites } from "./sites";

export type ReportHeader = {
  professional: string;
  license: string;
  certification: string;
  social: string;
};

export const defaultHeader: ReportHeader = {
  professional: "Lic. Roberta Dagnino",
  license: "M.P. 2313",
  certification: "ISAK 1",
  social: "@nutrifree_",
};

export type ReportSnapshot = {
  version: 1;
  header: ReportHeader;
  patient_name: string;
  assessed_on: string;
  generated_on: string;
  sport: string;
  /** Pares etiqueta/valor de mediciones, agrupados. */
  measurements: { title: string; rows: { label: string; value: string }[] }[];
  summary: { label: string; value: string }[];
  results: { label: string; value: string; method: string }[];
  comparison: {
    columns: string[];
    rows: { label: string; cells: string[] }[];
  };
  goals: string[];
  observations: string;
};

type Goal = Tables<"clinical_goals">;

const groupTitles = {
  basica: "Medidas básicas",
  pliegue: "Pliegues (mm)",
  perimetro: "Perímetros (cm)",
  diametro: "Diámetros (cm)",
} as const;

export function goalText(goal: Goal) {
  const unit = goal.unit ? ` ${goal.unit}` : "";
  const target =
    goal.target_value !== null
      ? `${formatClinical(goal.target_value)}${unit}`
      : goal.target_min !== null && goal.target_max !== null
        ? `${formatClinical(goal.target_min)} a ${formatClinical(goal.target_max)}${unit}`
        : (goal.qualitative_target ?? "");
  return `${goal.indicator.replaceAll("_", " ")}: ${target}`.trim();
}

export function buildReportSnapshot({
  patientName,
  assessment,
  assessments,
  measurements,
  results,
  goals,
  header,
  generatedOn,
  includeComparison,
}: {
  patientName: string;
  assessment: Tables<"anthropometry_assessments">;
  assessments: Tables<"anthropometry_assessments">[];
  measurements: Tables<"anthropometry_measurements">[];
  results: Tables<"anthropometry_results">[];
  goals: Goal[];
  header: ReportHeader;
  generatedOn: string;
  includeComparison: boolean;
}): ReportSnapshot {
  const own = new Map(
    measurements
      .filter((entry) => entry.assessment_id === assessment.id)
      .map((entry) => [entry.site, entry.final_value]),
  );
  const ownResults = results.filter(
    (entry) => entry.assessment_id === assessment.id,
  );
  const thisAndBefore = chronological(assessments)
    .filter((entry) => entry.assessed_on <= assessment.assessed_on)
    .slice(-4);
  const rows = buildRows(thisAndBefore, measurements, results);
  const comparable = ["peso", "imc", "icc", "sum6", "sum8"];

  return {
    version: 1,
    header,
    patient_name: patientName,
    assessed_on: assessment.assessed_on,
    generated_on: generatedOn,
    sport: [assessment.sport, assessment.position].filter(Boolean).join(" · "),
    measurements: (Object.keys(groupTitles) as (keyof typeof groupTitles)[])
      .map((group) => ({
        title: groupTitles[group],
        rows: sites
          .filter((entry) => entry.group === group && own.has(entry.site))
          .map((entry) => ({
            label: entry.label,
            value: formatClinical(
              own.get(entry.site),
              group === "pliegue"
                ? "pliegue"
                : group === "basica" && entry.site === "peso"
                  ? "peso"
                  : "perimetro",
            ),
          })),
      }))
      .filter((group) => group.rows.length),
    summary: [
      { label: "IMC (kg/m²)", value: formatClinical(assessment.bmi, "imc") },
      {
        label: "ICC (cintura/cadera)",
        value: formatClinical(assessment.waist_hip_ratio, "icc"),
      },
      {
        label: "Σ6 pliegues (mm)",
        value: formatClinical(assessment.sum_6_skinfolds_mm, "pliegue"),
      },
      {
        label: "Σ8 pliegues (mm)",
        value: formatClinical(assessment.sum_8_skinfolds_mm, "pliegue"),
      },
    ],
    results: ownResults.map((entry) => ({
      label: entry.result_type.replaceAll("_", " "),
      value: formatClinical(entry.value, "composicionKg", { unit: entry.unit }),
      method: `${entry.method_name ?? "Método interno"} v${entry.method_version}`,
    })),
    comparison: includeComparison
      ? {
          columns: thisAndBefore.map((entry) => formatDate(entry.assessed_on)),
          rows: rows
            .filter((row) => comparable.includes(row.id) || row.method)
            .map((row) => ({
              label: row.unit ? `${row.label} (${row.unit})` : row.label,
              cells: thisAndBefore.map((entry) =>
                formatClinical(row.values.get(entry.id) ?? null, row.magnitude),
              ),
            })),
        }
      : { columns: [], rows: [] },
    goals: goals.filter((goal) => goal.status === "activo").map(goalText),
    observations: assessment.observations ?? "",
  };
}
