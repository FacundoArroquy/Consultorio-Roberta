import { describe, expect, it } from "vitest";
import { matchesTemplate, parseTags } from "./templates-logic";

const row = {
  name: "Plan hipocalórico",
  category: "Descenso",
  objective: "Mejorar el perfil lipídico",
  tags: ["celiaquia", "1800"],
};

describe("planes base", () => {
  it("busca sin distinguir tildes ni mayúsculas", () => {
    expect(matchesTemplate(row, { text: "HIPOCALORICO", tag: "" })).toBe(true);
    expect(matchesTemplate(row, { text: "lipidico", tag: "" })).toBe(true);
    expect(matchesTemplate(row, { text: "vegano", tag: "" })).toBe(false);
  });

  it("filtra por etiqueta", () => {
    expect(matchesTemplate(row, { text: "", tag: "celiaquia" })).toBe(true);
    expect(matchesTemplate(row, { text: "", tag: "diabetes" })).toBe(false);
  });

  it("normaliza las etiquetas", () => {
    expect(parseTags(" Celiaquía, sin TACC,celiaquía,, ")).toEqual([
      "celiaquía",
      "sin tacc",
    ]);
  });
});
