import { describe, expect, it } from "vitest";
import { cellKey, cellLines, isEmptyCell } from "./menus-logic";

const cell = {
  preparation: "Tostadas",
  ingredients: "40 g de pan",
  notes: "Sin sal",
};

describe("menús", () => {
  it("un menú complementario no muestra ingredientes ni notas", () => {
    expect(cellLines(cell, true)).toEqual(["Tostadas"]);
    expect(cellLines(cell, false)).toEqual([
      "Tostadas",
      "40 g de pan",
      "Sin sal",
    ]);
  });

  it("ignora campos vacíos y celdas inexistentes", () => {
    expect(cellLines(undefined, false)).toEqual([]);
    expect(
      cellLines({ preparation: " ", ingredients: null, notes: "" }, false),
    ).toEqual([]);
  });

  it("detecta una celda vacía", () => {
    expect(
      isEmptyCell({ preparation: " ", ingredients: "", notes: null }),
    ).toBe(true);
    expect(isEmptyCell(cell)).toBe(false);
    expect(cellKey(1, "cena")).toBe("1:cena");
  });
});
