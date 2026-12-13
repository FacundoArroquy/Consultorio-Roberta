import { describe, expect, it } from "vitest";
import { parseLegacyExport } from "./legacy-export";

const valid = {
  format: "consultorio-export",
  version: 1,
  exported_at: "2026-12-13T15:30:00.000Z",
  localStorage: { consultorioPacientes: [] },
  indexedDb: { consultorioEstudios: [] },
  supabase: null,
};

describe("exportación del prototipo", () => {
  it("acepta el sobre que genera el exportador", () => {
    expect(parseLegacyExport(JSON.stringify(valid)).ok).toBe(true);
    expect(
      parseLegacyExport(
        JSON.stringify({
          ...valid,
          supabase: { tables: { patients: [{ id: "1" }] } },
        }),
      ).ok,
    ).toBe(true);
  });

  it("rechaza texto que no es JSON y otros formatos", () => {
    expect(parseLegacyExport("no json")).toEqual({
      ok: false,
      message: "El archivo no es un JSON válido.",
    });
    expect(
      parseLegacyExport(JSON.stringify({ ...valid, format: "otro" })).ok,
    ).toBe(false);
    expect(parseLegacyExport(JSON.stringify({ ...valid, version: 2 })).ok).toBe(
      false,
    );
    expect(parseLegacyExport("[]").ok).toBe(false);
  });
});
