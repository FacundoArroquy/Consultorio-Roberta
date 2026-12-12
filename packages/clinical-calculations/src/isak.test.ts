import { describe, expect, it } from "vitest";
import { icc, imc } from "./basic";
import {
  missingSkinfolds,
  perimetro_corregido,
  sum6_pliegues,
  sum8_pliegues,
} from "./isak";

const mm = (value: number | null) => ({ value, unit: "mm" });
const base = {
  triceps: mm(10),
  subescapular: mm(12),
  supraespinal: mm(14),
  abdominal: mm(16),
  muslo_anterior: mm(18),
  pantorrilla_medial: mm(20),
  biceps: mm(8),
  cresta_iliaca: mm(15),
};

describe("ISAK", () => {
  it("calcula Σ6 y Σ8 del caso base", () => {
    expect(sum6_pliegues(base)).toMatchObject({ ok: true, value: 90 });
    expect(sum8_pliegues(base)).toMatchObject({ ok: true, value: 113 });
  });

  it("sin bíceps calcula Σ6 pero no Σ8, y no suma cero", () => {
    const without = { ...base, biceps: undefined };
    expect(sum6_pliegues(without).value).toBe(90);
    expect(sum8_pliegues(without)).toMatchObject({ ok: true, value: null });
    expect(missingSkinfolds(without, true)).toEqual(["biceps"]);
  });

  it("sin un pliegue de Σ6 ninguna sumatoria se calcula", () => {
    const without = { ...base, abdominal: mm(null) };
    expect(sum6_pliegues(without).value).toBeNull();
    expect(sum8_pliegues(without).value).toBeNull();
  });

  it("rechaza negativos y unidades incorrectas", () => {
    expect(sum6_pliegues({ ...base, triceps: mm(-10) })).toMatchObject({
      ok: false,
      error: "NEGATIVE_VALUE",
    });
    expect(
      sum6_pliegues({ ...base, triceps: { value: 1, unit: "cm" } }),
    ).toMatchObject({ ok: false, error: "UNIT_INCOMPATIBLE" });
  });

  it("calcula el perímetro corregido", () => {
    const result = perimetro_corregido({ value: 30, unit: "cm" }, mm(10));
    expect(result.value).toBeCloseTo(26.8584, 4);
    expect(
      perimetro_corregido({ value: 30, unit: "cm" }, { value: 1, unit: "cm" }),
    ).toMatchObject({ ok: false, error: "UNIT_INCOMPATIBLE" });
  });

  it("IMC e ICC del caso base", () => {
    expect(
      imc({ value: 80, unit: "kg" }, { value: 180, unit: "cm" }).value,
    ).toBeCloseTo(24.69, 2);
    expect(
      icc({ value: 80, unit: "cm" }, { value: 100, unit: "cm" }).value,
    ).toBeCloseTo(0.8, 2);
  });
});
