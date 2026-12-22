import { describe, expect, it } from "vitest";
import { age, bmi, shortDate, weightChanges } from "./format";

describe("formatos de las vistas", () => {
  it("calcula IMC solo con peso y talla", () => {
    expect(bmi("70", "1.75")).toBe("22.9");
    expect(bmi("70", "")).toBe("");
  });
  it("calcula la edad antes y después del cumpleaños", () => {
    expect(age("2000-06-15", new Date(2026, 5, 14))).toBe(25);
    expect(age("2000-06-15", new Date(2026, 5, 15))).toBe(26);
  });
  it("salta los controles sin peso al calcular el cambio", () => {
    expect(weightChanges(["70", "", "71.5", "69"])).toEqual([
      "",
      "",
      "+1.5",
      "-2.5",
    ]);
  });
  it("muestra la fecha en formato local", () => {
    expect(shortDate("2026-12-21")).toBe("21/12/2026");
    expect(shortDate("")).toBe("—");
  });
});
