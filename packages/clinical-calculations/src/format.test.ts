import { describe, expect, test } from "vitest";
import { formatClinical } from "./format";

describe("formatClinical", () => {
  test("CALC-020 muestra los decimales clínicos del caso sintético", () => {
    expect(formatClinical(24.691358, "imc")).toBe("24,7");
    expect(formatClinical(0.8, "icc")).toBe("0,80");
    expect(formatClinical(-5.882352, "variacionPorcentual")).toBe("−5,88 %");
  });

  test.each(["peso", "talla", "perimetro", "pliegue"] as const)(
    "%s usa un decimal",
    (magnitude) => {
      expect(formatClinical(80, magnitude)).toBe("80,0");
    },
  );

  test("agrupa miles y separa las unidades", () => {
    expect(formatClinical(1850, "numero", { unit: "kcal" })).toBe("1.850 kcal");
    expect(formatClinical(-3, "puntosPorcentuales")).toBe("−3 pp");
    expect(formatClinical(5.88, "porcentaje")).toBe("5,88 %");
  });

  test("aplica hasta dos decimales a composición y conserva la escala del informe", () => {
    expect(formatClinical(18.258, "composicionKg", { unit: "kg" })).toBe(
      "18,26 kg",
    );
    expect(formatClinical(18, "composicionKg")).toBe("18");
    expect(
      formatClinical(5.8, "laboratorio", { reportDecimals: 3, unit: "mg/dL" }),
    ).toBe("5,800 mg/dL");
    expect(formatClinical(5.8123, "laboratorio")).toBe("5,8123");
    expect(formatClinical(1e-22)).toBe("0,0000000000000000000001");
  });

  test.each([null, undefined, NaN, Infinity, -Infinity])(
    "muestra — para %s",
    (value) => {
      expect(formatClinical(value, "peso", { unit: "kg" })).toBe("—");
    },
  );

  test("conserva un cero válido y detecta una escala inválida", () => {
    expect(formatClinical(0, "peso")).toBe("0,0");
    expect(formatClinical(5, "laboratorio", { reportDecimals: -1 })).toBe("—");
  });
});
