import { describe, expect, it } from "vitest";
import type { Tables } from "@nutrifree/types";
import { buildReportSnapshot, defaultHeader } from "./report-snapshot";

const assessment = (id: string, assessed_on: string, extra = {}) =>
  ({
    id,
    assessed_on,
    created_at: `${assessed_on}T10:00:00Z`,
    bmi: 24.69,
    waist_hip_ratio: 0.8,
    sum_6_skinfolds_mm: 90,
    sum_8_skinfolds_mm: null,
    sport: "Running",
    position: null,
    observations: "Sin novedades",
    ...extra,
  }) as Tables<"anthropometry_assessments">;
const measurement = (
  assessment_id: string,
  site: string,
  final_value: number,
) =>
  ({
    assessment_id,
    site,
    final_value,
  }) as Tables<"anthropometry_measurements">;

describe("informe A4 antropométrico", () => {
  const first = assessment("a", "2026-01-10");
  const second = assessment("b", "2026-03-10");
  const snapshot = buildReportSnapshot({
    patientName: "Paciente Sintético",
    assessment: second,
    assessments: [second, first],
    measurements: [
      measurement("a", "peso", 85),
      measurement("b", "peso", 80),
      measurement("b", "pliegue_triceps", 10),
    ],
    results: [],
    goals: [],
    header: defaultHeader,
    generatedOn: "2026-03-11",
    includeComparison: true,
  });

  it("usa el encabezado configurable con los datos por defecto", () => {
    expect(snapshot.header).toEqual({
      professional: "Lic. Roberta Dagnino",
      license: "M.P. 2313",
      certification: "ISAK 1",
      social: "@nutrifree_",
    });
  });

  it("incluye solo las mediciones de la evaluación y sus sumatorias", () => {
    expect(snapshot.measurements.flatMap((group) => group.rows)).toEqual([
      { label: "Peso", value: "80,0" },
      { label: "Tríceps", value: "10,0" },
    ]);
    expect(snapshot.summary).toContainEqual({
      label: "Σ6 pliegues (mm)",
      value: "90,0",
    });
    expect(snapshot.summary).toContainEqual({
      label: "Σ8 pliegues (mm)",
      value: "—",
    });
  });

  it("compara con las evaluaciones anteriores y no incluye somatotipo", () => {
    expect(snapshot.comparison.columns).toHaveLength(2);
    expect(snapshot.comparison.rows[0]).toMatchObject({
      label: "Peso (kg)",
      cells: ["85,0", "80,0"],
    });
    expect(JSON.stringify(snapshot).toLowerCase()).not.toContain("somatotipo");
  });
});
