import { describe, expect, it } from "vitest";
import { isExecutableMethod, methodActions } from "./methods";

describe("registro de métodos", () => {
  it("solo un método aprobado es ejecutable", () => {
    expect(isExecutableMethod("aprobado")).toBe(true);
    for (const status of ["pendiente", "validacion", "obsoleto", "x"])
      expect(isExecutableMethod(status)).toBe(false);
  });

  it("aprobar solo es posible antes de aprobar y un obsoleto no tiene acciones", () => {
    expect(methodActions("pendiente")).toContain("aprobar");
    expect(methodActions("validacion")).toContain("aprobar");
    expect(methodActions("aprobado")).toEqual(["obsoleto"]);
    expect(methodActions("obsoleto")).toEqual([]);
  });
});
