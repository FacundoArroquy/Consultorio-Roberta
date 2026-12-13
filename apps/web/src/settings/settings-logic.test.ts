import { describe, expect, it } from "vitest";
import {
  canChangeMember,
  parseMinutes,
  readWorkingHours,
  validateWorkingHours,
} from "./settings-logic";

describe("configuración", () => {
  it("lee horarios guardados y tolera datos inválidos", () => {
    const hours = readWorkingHours({
      "1": { open: "09:00", close: "18:00" },
      "2": "x",
    });
    expect(hours["1"]).toEqual({ open: "09:00", close: "18:00" });
    expect(hours["2"]).toBeNull();
    expect(readWorkingHours(null)["7"]).toBeNull();
  });

  it("valida que el cierre sea posterior a la apertura", () => {
    expect(
      validateWorkingHours({ "1": { open: "09:00", close: "18:00" } }),
    ).toBeNull();
    expect(
      validateWorkingHours({ "3": { open: "18:00", close: "09:00" } }),
    ).toContain("Miércoles");
  });

  it("valida la duración del turno", () => {
    expect(parseMinutes("45")).toBe(45);
    expect(parseMinutes("0")).toBeNull();
    expect(parseMinutes("4,5")).toBeNull();
    expect(parseMinutes("999")).toBeNull();
  });

  it("no permite cambiarse a una misma", () => {
    expect(canChangeMember("a", "a")).toBe(false);
    expect(canChangeMember("a", "b")).toBe(true);
  });
});
