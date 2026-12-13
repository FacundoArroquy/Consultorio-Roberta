import { describe, expect, it } from "vitest";
import {
  buildTableReport,
  defaultHeader,
  headerFromConfig,
} from "./report-model";

describe("informes generales", () => {
  it("completa con los valores por defecto lo que falta en la configuración", () => {
    expect(headerFromConfig(null)).toEqual(defaultHeader);
    expect(
      headerFromConfig({ professional: "Lic. Prueba", license: " " }),
    ).toEqual({
      ...defaultHeader,
      professional: "Lic. Prueba",
    });
  });

  it("el snapshot guarda solo las filas elegidas, sin ids internos", () => {
    const snapshot = buildTableReport({
      type: "evolucion",
      title: "Evolución",
      header: defaultHeader,
      patientName: "Paciente Sintético",
      generatedOn: "2026-12-13",
      columns: ["01/12/2026"],
      rows: [{ id: "peso", label: "Peso (kg)", cells: ["80,0"] }],
      notes: [],
    });
    expect(snapshot.rows).toEqual([{ label: "Peso (kg)", cells: ["80,0"] }]);
    expect(snapshot.version).toBe(1);
  });
});
