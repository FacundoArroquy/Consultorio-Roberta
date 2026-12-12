import { describe, expect, it } from "vitest";
import type { Tables } from "@nutrifree/types";
import { buildRows, cellDelta, chronological } from "./comparison-data";

const assessment = (id: string, assessed_on: string, extra = {}) =>
  ({
    id,
    assessed_on,
    created_at: `${assessed_on}T10:00:00Z`,
    bmi: null,
    waist_hip_ratio: null,
    sum_6_skinfolds_mm: null,
    sum_8_skinfolds_mm: null,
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
const result = (assessment_id: string, method_name: string, value: number) =>
  ({
    assessment_id,
    result_type: "masa_adiposa",
    origin: "externo",
    method_name,
    method_version: "1",
    value,
    unit: "kg",
  }) as Tables<"anthropometry_results">;

const a = assessment("a", "2026-01-10", { sum_6_skinfolds_mm: 100 });
const b = assessment("b", "2026-03-10", { sum_6_skinfolds_mm: 90 });
const c = assessment("c", "2026-02-10");

describe("tabla comparativa", () => {
  it("ordena por fecha y omite filas sin datos", () => {
    expect(chronological([b, c, a]).map((entry) => entry.id)).toEqual([
      "a",
      "c",
      "b",
    ]);
    const rows = buildRows([a, b], [measurement("a", "peso", 80)], []);
    expect(rows.map((row) => row.id)).toEqual(["peso", "sum6"]);
  });

  it("no mezcla métodos distintos en la misma fila", () => {
    const rows = buildRows(
      [a, b],
      [],
      [result("a", "Método X", 20), result("b", "Método Y", 19)],
    );
    expect(rows.filter((row) => row.method)).toHaveLength(2);
  });

  it("calcula Δ y Δ% contra inicial, anterior y elegida", () => {
    const ordered = chronological([a, b, c]);
    const rows = buildRows(
      ordered,
      [
        measurement("a", "peso", 85),
        measurement("c", "peso", 82),
        measurement("b", "peso", 80),
      ],
      [],
    );
    const weight = rows.find((row) => row.id === "peso")!;
    expect(cellDelta(weight, ordered, 2, { mode: "inicial" })?.abs).toBeCloseTo(
      -5,
    );
    expect(cellDelta(weight, ordered, 2, { mode: "inicial" })?.pct).toBeCloseTo(
      -5.88,
      2,
    );
    expect(
      cellDelta(weight, ordered, 2, { mode: "anterior" })?.abs,
    ).toBeCloseTo(-2);
    expect(
      cellDelta(weight, ordered, 2, { mode: "elegida", id: "c" })?.abs,
    ).toBeCloseTo(-2);
    expect(cellDelta(weight, ordered, 0, { mode: "inicial" })).toBeNull();
  });
});
