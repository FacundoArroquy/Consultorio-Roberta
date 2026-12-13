import { describe, expect, it } from "vitest";
import { actionLabel, historyFileName, tableLabel } from "./audit-logic";

describe("auditoría", () => {
  it("traduce acciones y tablas, y deja lo desconocido tal cual", () => {
    expect(actionLabel("export")).toBe("Exportación");
    expect(actionLabel("otra")).toBe("otra");
    expect(tableLabel("consultations")).toBe("Consulta");
    expect(tableLabel("tabla_nueva")).toBe("tabla_nueva");
  });

  it("nombra la exportación sin el nombre del paciente", () => {
    expect(
      historyFileName(
        "12345678-aaaa-bbbb-cccc-dddddddddddd",
        new Date("2026-12-13T10:00:00Z"),
      ),
    ).toBe("historia-clinica-12345678-2026-12-13.json");
  });
});
