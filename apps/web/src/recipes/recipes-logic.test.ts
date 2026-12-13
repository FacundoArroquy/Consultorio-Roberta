import { describe, expect, it } from "vitest";
import {
  ingredientText,
  scaleFactor,
  scaleIngredients,
  toPayload,
} from "./recipes-logic";

describe("recetas", () => {
  it("calcula el factor de escala y rechaza valores inválidos", () => {
    expect(scaleFactor(4, 8)).toBe(2);
    expect(scaleFactor(null, 8)).toBeNull();
    expect(scaleFactor(4, 0)).toBeNull();
  });

  it("escala solo cantidades", () => {
    const scaled = scaleIngredients(
      [
        { name: "Avena", quantity: 100, unit: "g", notes: null },
        { name: "Canela", quantity: null, unit: null, notes: null },
      ],
      1.5,
    );
    expect(scaled.map((row) => row.quantity)).toEqual([150, null]);
  });

  it("describe un ingrediente", () => {
    expect(
      ingredientText({
        name: "Avena",
        quantity: 1.5,
        unit: "taza",
        notes: "arrollada",
      }),
    ).toBe("1,5 taza Avena (arrollada)");
    expect(
      ingredientText({
        name: "Canela",
        quantity: null,
        unit: null,
        notes: null,
      }),
    ).toBe("Canela");
  });

  it("arma el payload y exige unidad con cantidad", () => {
    expect(
      toPayload([{ name: " ", quantity: "", unit: "", notes: "" }]),
    ).toEqual([]);
    expect(
      toPayload([{ name: "Sal", quantity: "5", unit: "", notes: "" }]),
    ).toBeNull();
    expect(
      toPayload([{ name: "Sal", quantity: "-1", unit: "g", notes: "" }]),
    ).toBeNull();
    expect(
      toPayload([{ name: "Sal", quantity: "2,5", unit: "g", notes: "" }]),
    ).toEqual([{ name: "Sal", quantity: "2.5", unit: "g", notes: null }]);
  });
});
