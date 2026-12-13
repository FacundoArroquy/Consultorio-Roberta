import { describe, expect, it } from "vitest";
import { buildCarnetSnapshot } from "./carnet-snapshot";
import type { EvolutionRow } from "./evolution-indicators";

const row = (overrides: Partial<EvolutionRow>): EvolutionRow =>
  ({
    consultation_id: "c1",
    consultation_on: "2026-10-01",
    weight_kg: 85,
    bmi: 26.234,
    waist_cm: null,
    body_fat_pct: null,
    skeletal_muscle_pct: null,
    visceral_fat_level: null,
    omron_device_model: null,
    ...overrides,
  }) as EvolutionRow;

describe("buildCarnetSnapshot", () => {
  it("guarda lo mostrado, con faltantes como guion y sin datos clínicos extra", () => {
    const snapshot = buildCarnetSnapshot({
      patientName: "Paciente Sintético",
      rows: [
        row({}),
        row({
          consultation_id: "c2",
          consultation_on: "2026-10-15",
          weight_kg: 82,
          body_fat_pct: 30,
          omron_device_model: "Omron sintético",
        }),
      ],
      columnIds: ["peso", "imc", "grasa_omron_pct", "notas"],
      notes: { c2: " Buen control " },
      generatedOn: "2026-12-12",
    });
    expect(snapshot.columns.map((column) => column.id)).toEqual([
      "peso",
      "imc",
      "grasa_omron_pct",
      "notas",
    ]);
    expect(snapshot.rows[0]).toEqual({
      consultation_id: "c1",
      date: "01/10/2026",
      cells: { peso: "85,0", imc: "26,2", grasa_omron_pct: "—", notas: "" },
    });
    expect(snapshot.rows[1]?.cells).toMatchObject({
      grasa_omron_pct: expect.stringMatching(/^30\s%$/),
      notas: "Buen control",
    });
    expect(snapshot.method).toBe(
      "Peso e IMC: medidos en consulta. Grasa: estimación con equipo Omron (Omron sintético).",
    );
    expect(JSON.stringify(snapshot)).not.toMatch(/observ|medic|diagn/i);
  });
});
