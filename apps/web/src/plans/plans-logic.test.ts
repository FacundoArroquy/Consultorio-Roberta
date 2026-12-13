import { describe, expect, it } from "vitest";
import { actionsFor, isLocked } from "./plans-logic";

describe("acciones de planes", () => {
  it("solo se entrega una versión aprobada", () => {
    expect(actionsFor("aprobado")).toContain("entregar");
    for (const status of ["borrador", "pendiente_revision", "entregado"])
      expect(actionsFor(status)).not.toContain("entregar");
  });

  it("aprobar exige haber pasado por revisión", () => {
    expect(actionsFor("borrador")).not.toContain("aprobar");
    expect(actionsFor("pendiente_revision")).toContain("aprobar");
  });

  it("una versión entregada o reemplazada solo se duplica", () => {
    expect(actionsFor("entregado")).toEqual(["duplicar"]);
    expect(actionsFor("reemplazado")).toEqual(["duplicar"]);
    expect(isLocked("entregado")).toBe(true);
    expect(isLocked("borrador")).toBe(false);
  });
});
