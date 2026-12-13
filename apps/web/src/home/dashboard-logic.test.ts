import { describe, expect, it } from "vitest";
import { countBy, periodRange } from "./dashboard-logic";

describe("dashboard", () => {
  it("calcula el rango de cada período", () => {
    expect(periodRange("hoy", "2026-12-13")).toEqual({
      from: "2026-12-13",
      to: "2026-12-13",
    });
    expect(periodRange("semana", "2026-12-13")).toEqual({
      from: "2026-12-07",
      to: "2026-12-13",
    });
    expect(periodRange("mes", "2026-12-13")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  it("un rango inválido vuelve a hoy", () => {
    expect(
      periodRange("rango", "2026-12-13", {
        from: "2026-12-20",
        to: "2026-12-01",
      }),
    ).toEqual({
      from: "2026-12-13",
      to: "2026-12-13",
    });
    expect(
      periodRange("rango", "2026-12-13", {
        from: "2026-12-01",
        to: "2026-12-05",
      }),
    ).toEqual({
      from: "2026-12-01",
      to: "2026-12-05",
    });
  });

  it("cuenta pacientes por estado", () => {
    const counts = countBy(
      [{ s: "activo" }, { s: "activo" }, { s: "alta" }, { s: null }],
      (row) => row.s,
    );
    expect(counts.get("activo")).toBe(2);
    expect(counts.get("alta")).toBe(1);
    expect(counts.size).toBe(2);
  });
});
