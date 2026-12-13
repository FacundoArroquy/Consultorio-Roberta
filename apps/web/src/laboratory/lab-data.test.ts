import { describe, expect, it } from "vitest";
import type { Tables } from "@nutrifree/types";
import { buildSeries, buildTable, isOutOfRange, resultText } from "./lab-data";

const analyte = (id: string, result_kind = "numerico") =>
  ({ id, name: id, result_kind }) as Tables<"laboratory_analytes">;
const study = (id: string, extracted_on: string) =>
  ({
    id,
    extracted_on,
    created_at: `${extracted_on}T10:00:00Z`,
    laboratory_name: "Lab sintético",
  }) as Tables<"laboratory_studies">;
const result = (study_id: string, analyte_id: string, extra = {}) =>
  ({
    id: `${study_id}-${analyte_id}`,
    study_id,
    analyte_id,
    numeric_value: 90,
    unit: "mg/dL",
    comparator: null,
    qualitative_value: null,
    reference_low: 70,
    reference_high: 100,
    ...extra,
  }) as Tables<"laboratory_results">;

describe("vista por analito", () => {
  it("marca fuera de referencia solo valores exactos", () => {
    expect(isOutOfRange(result("s", "a", { numeric_value: 110 }))).toBe(true);
    expect(isOutOfRange(result("s", "a", { numeric_value: 60 }))).toBe(true);
    expect(isOutOfRange(result("s", "a"))).toBe(false);
    expect(
      isOutOfRange(result("s", "a", { numeric_value: 110, comparator: ">" })),
    ).toBe(false);
  });

  it("muestra el operador, el valor y la unidad como se cargaron", () => {
    expect(
      resultText(result("s", "a", { comparator: "<", numeric_value: 2.5 })),
    ).toBe("<2,5 mg/dL");
    expect(
      resultText(
        result("s", "a", {
          numeric_value: null,
          qualitative_value: "Negativo",
          unit: null,
        }),
      ),
    ).toBe("Negativo");
  });

  it("arma la tabla solo con analitos que tienen resultados", () => {
    const rows = buildTable(
      [analyte("a"), analyte("b")],
      [result("s1", "a"), result("s2", "a", { unit: "mmol/L" })],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].units).toEqual(["mg/dL", "mmol/L"]);
  });

  it("no mezcla unidades en el gráfico y usa la del último resultado", () => {
    const series = buildSeries(
      analyte("a"),
      [
        study("s1", "2026-01-01"),
        study("s2", "2026-02-01"),
        study("s3", "2026-03-01"),
      ],
      [
        result("s1", "a", { unit: "mmol/L", numeric_value: 5 }),
        result("s2", "a"),
        result("s3", "a", { numeric_value: 95 }),
      ],
    );
    expect(series?.unit).toBe("mg/dL");
    expect(series?.points.map((point) => point.value)).toEqual([90, 95]);
    expect(series?.excluded).toBe(1);
    expect(series?.band).toEqual({ low: 70, high: 100 });
  });

  it("no dibuja la banda si la referencia cambió entre estudios", () => {
    const series = buildSeries(
      analyte("a"),
      [study("s1", "2026-01-01"), study("s2", "2026-02-01")],
      [result("s1", "a"), result("s2", "a", { reference_high: 110 })],
    );
    expect(series?.band).toBeNull();
    expect(series?.bandChanged).toBe(true);
  });

  it("los analitos cualitativos no se grafican", () => {
    expect(
      buildSeries(
        analyte("a", "cualitativo"),
        [study("s1", "2026-01-01")],
        [result("s1", "a")],
      ),
    ).toBeNull();
  });
});
