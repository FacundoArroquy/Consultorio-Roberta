import { describe, expect, it } from "vitest";
import * as calc from "./basic";
import { formatClinical } from "./format";

const measure = (value: number, unit = "kg") => ({ value, unit });
const series = (value: number, unit = "kg") => ({
  value,
  unit,
  indicator: "medicion",
  methodId: "serie",
  version: "v1",
});
const value = (result: calc.CalculationResult) => {
  expect(result.ok).toBe(true);
  return result.value;
};

describe("Fórmulas básicas v1", () => {
  it("calcula IMC sin redondeo ni clasificación, e ICC", () => {
    const bmi = calc.imc(measure(80), measure(180, "cm"));
    expect(bmi).toEqual({
      ok: true,
      value: 80 / 1.8 ** 2,
      methodId: "imc",
      version: "v1",
    });
    expect(formatClinical(value(bmi), "imc")).toBe("24,7");
    expect(
      formatClinical(
        value(calc.icc(measure(80, "cm"), measure(100, "cm"))),
        "icc",
      ),
    ).toBe("0,80");
  });

  it("calcula diferencias, puntos porcentuales y distancia a un objetivo", () => {
    expect(value(calc.delta_abs(series(80), series(85)))).toBe(-5);
    expect(
      formatClinical(
        value(calc.delta_pct(series(80), series(85))),
        "variacionPorcentual",
      ),
    ).toBe("−5,88 %");
    expect(
      formatClinical(
        value(calc.delta_pp(series(27, "%"), series(30, "%"))),
        "puntosPorcentuales",
      ),
    ).toBe("−3 pp");
    expect(value(calc.distancia_objetivo(measure(80), measure(75)))).toBe(5);
    expect(value(calc.distancia_objetivo(measure(80), null))).toBeNull();
  });

  it("conserva la precisión de las estimaciones Omron", () => {
    expect(value(calc.omron_masa_grasa_kg(measure(80), measure(25, "%")))).toBe(
      20,
    );
    expect(
      value(calc.omron_masa_libre_grasa_kg(measure(80), measure(25, "%"))),
    ).toBe(60);
    const fat = value(
      calc.omron_masa_grasa_kg(measure(72.35), measure(31.7, "%")),
    );
    const lean = value(
      calc.omron_masa_libre_grasa_kg(measure(72.35), measure(31.7, "%")),
    );
    expect(fat).toBeCloseTo(22.93495, 9);
    expect(lean).toBeCloseTo(49.41505, 9);
    expect(formatClinical(fat, "composicionKg")).toBe("22,93");
    expect(formatClinical(lean, "composicionKg")).toBe("49,42");
  });

  it("calcula macronutrientes y conserva la discrepancia de energía", () => {
    expect(value(calc.macro_g_kg(measure(120, "g/día"), measure(80)))).toBe(
      1.5,
    );
    const energy = [
      value(calc.energia_nutriente_kcal(measure(100, "g/día"), "proteina")),
      value(
        calc.energia_nutriente_kcal(
          measure(250, "g/día"),
          "hidratos_disponibles",
        ),
      ),
      value(calc.energia_nutriente_kcal(measure(60, "g/día"), "grasas")),
    ];
    expect(energy).toEqual([400, 1000, 540]);
    expect(
      value(calc.energia_nutriente_kcal(measure(20, "g/día"), "fibra")),
    ).toBeNull();
    const shares = energy.map((kcal) =>
      value(
        calc.pct_energetico(
          { value: kcal, unit: "kcal/día" },
          measure(2000, "kcal/día"),
        ),
      ),
    );
    expect(shares).toEqual([20, 50, 27]);
  });

  it("usa fechas civiles y la convención del 29 de febrero", () => {
    expect(value(calc.edad_en_fecha("2008-12-12", "2026-12-11"))).toBe(17);
    expect(value(calc.edad_en_fecha("2008-12-12", "2026-12-12"))).toBe(18);
    expect(value(calc.edad_en_fecha("2008-02-29", "2026-02-28"))).toBe(17);
    expect(value(calc.edad_en_fecha("2008-02-29", "2026-03-01"))).toBe(18);
    expect(value(calc.dias_entre_controles("2026-10-01", "2026-10-15"))).toBe(
      14,
    );
    expect(
      value(calc.dias_entre_controles("2026-02-30", "2026-03-01")),
    ).toBeNull();
  });

  it("conserva faltantes y ceros válidos", () => {
    expect(value(calc.imc(measure(80), null))).toBeNull();
    expect(value(calc.icc(measure(80, "cm"), null))).toBeNull();
    expect(value(calc.imc(measure(Infinity), measure(180, "cm")))).toBeNull();
    expect(value(calc.delta_abs(series(80), series(0)))).toBe(80);
    expect(value(calc.macro_g_kg(measure(120, "g/día"), null))).toBeNull();
    expect(value(calc.omron_masa_grasa_kg(measure(80), measure(0, "%")))).toBe(
      0,
    );
  });

  it.each([
    [calc.imc(measure(80), measure(0, "cm")), "ZERO_DENOMINATOR"],
    [calc.imc(measure(-80), measure(180, "cm")), "NEGATIVE_VALUE"],
    [calc.imc(measure(80), measure(1.8, "m")), "UNIT_INCOMPATIBLE"],
    [calc.icc(measure(-80, "cm"), measure(100, "cm")), "NEGATIVE_VALUE"],
    [calc.icc(measure(80, "cm"), measure(0, "cm")), "ZERO_DENOMINATOR"],
    [calc.delta_pct(series(80), series(0)), "ZERO_DENOMINATOR"],
    [calc.delta_pct(series(27, "%"), series(30, "%")), "UNIT_INCOMPATIBLE"],
    [
      calc.delta_abs(series(20), { ...series(24), methodId: "externo" }),
      "INCOMPATIBLE_SERIES",
    ],
    [
      calc.delta_abs(series(20), { ...series(24), version: "v2" }),
      "INCOMPATIBLE_SERIES",
    ],
    [calc.macro_g_kg(measure(120, "g/día"), measure(0)), "ZERO_DENOMINATOR"],
    [
      calc.pct_energetico(measure(400, "kcal/día"), measure(0, "kcal/día")),
      "ZERO_DENOMINATOR",
    ],
    [calc.omron_masa_muscular_kg(), "METHOD_NOT_APPROVED"],
    [calc.omron_masa_grasa_kg(measure(80), measure(120, "%")), "OUT_OF_RANGE"],
  ])("rechaza entradas inválidas con %j", (result, error) => {
    expect(result).toEqual({ ok: false, value: null, error });
  });
});
