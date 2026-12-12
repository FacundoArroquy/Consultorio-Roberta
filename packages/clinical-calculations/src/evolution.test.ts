import { describe, expect, it } from "vitest";
import {
  filterByDateRange,
  goalDistance,
  summarizeEvolution,
  validReadings,
} from "./evolution";
import type { EvolutionReading } from "./evolution";

const weight = { id: "peso", unit: "kg" };
const fat = { id: "grasa_omron_pct", unit: "%" };
const reading = (
  key: string,
  date: string,
  value: number | null,
  method?: string,
): EvolutionReading => ({ key, date, value, method });
const control = [
  reading("a", "2026-10-01", 85),
  reading("b", "2026-10-15", 82),
  reading("c", "2026-11-01", 80),
];

describe("Resumen de evolución", () => {
  it("compara contra el primer valor y cuenta los días entre controles", () => {
    const summary = summarizeEvolution(weight, control, { mode: "inicial" });
    expect(summary.initial?.key).toBe("a");
    expect(summary.latest).toMatchObject({ key: "c", value: 80 });
    expect(summary.delta).toBe(-5);
    expect(summary.deltaPct).toBeCloseTo(-5.882352941, 8);
    expect(summary.days).toBe(31);
  });

  it("compara contra el valor anterior o contra una consulta elegida", () => {
    expect(
      summarizeEvolution(weight, control, { mode: "anterior" }),
    ).toMatchObject({ reference: { key: "b" }, delta: -2, days: 17 });
    expect(
      summarizeEvolution(weight, control, { mode: "elegida", key: "b" }),
    ).toMatchObject({ reference: { key: "b" }, delta: -2, days: 17 });
  });

  it("con un solo dato muestra inicial y último iguales, sin diferencia", () => {
    const summary = summarizeEvolution(weight, [control[0]], {
      mode: "inicial",
    });
    expect(summary.initial).toEqual(summary.latest);
    expect(summary).toMatchObject({
      delta: null,
      deltaPct: null,
      days: null,
    });
    expect(
      summarizeEvolution(weight, [control[0]], { mode: "anterior" }),
    ).toMatchObject({ reference: null, delta: null });
  });

  it("sin datos devuelve todo vacío", () => {
    expect(summarizeEvolution(weight, [], { mode: "inicial" })).toEqual({
      initial: null,
      latest: null,
      reference: null,
      delta: null,
      deltaKind: "abs",
      deltaPct: null,
      days: null,
    });
    expect(
      summarizeEvolution(weight, [reading("a", "2026-10-01", null)], {
        mode: "inicial",
      }).latest,
    ).toBeNull();
  });

  it("ignora los faltantes y no los completa con cero", () => {
    const withGap = [
      reading("a", "2026-10-01", 85),
      reading("b", "2026-10-15", null),
      reading("c", "2026-11-01", 80),
      reading("d", "2026-11-15", null),
    ];
    const previous = summarizeEvolution(weight, withGap, { mode: "anterior" });
    expect(previous.latest?.key).toBe("c");
    expect(previous.reference?.key).toBe("a");
    expect(previous.delta).toBe(-5);
    expect(
      summarizeEvolution(weight, withGap, { mode: "elegida", key: "b" }),
    ).toMatchObject({ reference: null, delta: null, days: null });
  });

  it("elegir la misma consulta del último valor no genera diferencia", () => {
    expect(
      summarizeEvolution(weight, control, { mode: "elegida", key: "c" }),
    ).toMatchObject({ delta: null, deltaPct: null, days: null });
  });

  it("usa puntos porcentuales y no porcentaje para indicadores en %", () => {
    const summary = summarizeEvolution(
      fat,
      [reading("a", "2026-10-01", 30), reading("b", "2026-10-15", 27)],
      { mode: "inicial" },
    );
    expect(summary).toMatchObject({
      deltaKind: "pp",
      delta: -3,
      deltaPct: null,
    });
  });

  it("no arrastra ruido binario en las diferencias ni en la distancia", () => {
    const summary = summarizeEvolution(
      fat,
      [reading("a", "2026-10-01", 31.7), reading("b", "2026-10-15", 27.3)],
      { mode: "inicial" },
    );
    expect(summary.delta).toBe(-4.4);
    expect(
      goalDistance(reading("b", "2026-10-15", 31.7), "%", {
        target: 25.2,
        unit: "%",
      }),
    ).toBe(6.5);
  });

  it("no calcula el porcentaje cuando la referencia es cero", () => {
    const summary = summarizeEvolution(
      { id: "visceral", unit: "nivel" },
      [reading("a", "2026-10-01", 0), reading("b", "2026-10-15", 3)],
      { mode: "inicial" },
    );
    expect(summary).toMatchObject({ delta: 3, deltaPct: null, days: 14 });
  });

  it("ordena por fecha aunque lleguen desordenados y sin modificar la entrada", () => {
    const shuffled = [control[2], control[0], control[1]];
    const copy = [...shuffled];
    expect(
      summarizeEvolution(weight, shuffled, { mode: "inicial" }).initial?.key,
    ).toBe("a");
    expect(shuffled).toEqual(copy);
  });

  it("no mezcla equipos: usa solo el método del último valor", () => {
    const readings = [
      reading("a", "2026-10-01", 30, "Equipo A"),
      reading("b", "2026-10-15", 25, "Equipo B"),
      reading("c", "2026-11-01", 24, "Equipo B"),
    ];
    expect(validReadings(readings).map(({ key }) => key)).toEqual(["b", "c"]);
    expect(
      summarizeEvolution(fat, readings, { mode: "inicial" }),
    ).toMatchObject({ initial: { key: "b" }, delta: -1, days: 17 });
    expect(
      summarizeEvolution(fat, readings, { mode: "elegida", key: "a" })
        .reference,
    ).toBeNull();
  });
});

describe("Distancia al objetivo y filtro de fechas", () => {
  const latest = reading("c", "2026-11-01", 80);

  it("calcula la distancia solo con un objetivo numérico y la misma unidad", () => {
    expect(goalDistance(latest, "kg", { target: 75, unit: "kg" })).toBe(5);
    expect(goalDistance(latest, "kg", { target: 82, unit: "kg" })).toBe(-2);
  });

  it("no calcula con objetivo ausente, de rango, sin valor o con otra unidad", () => {
    expect(goalDistance(latest, "kg", null)).toBeNull();
    expect(goalDistance(latest, "kg", { target: null, unit: "kg" })).toBeNull();
    expect(goalDistance(null, "kg", { target: 75, unit: "kg" })).toBeNull();
    expect(
      goalDistance(reading("c", "2026-11-01", null), "kg", {
        target: 75,
        unit: "kg",
      }),
    ).toBeNull();
    expect(goalDistance(latest, "kg", { target: 75, unit: "cm" })).toBeNull();
  });

  it("filtra por rango inclusivo y acepta límites abiertos", () => {
    const keys = (from: string | null, to: string | null) =>
      filterByDateRange(control, from, to).map(({ key }) => key);
    expect(keys("2026-10-15", "2026-11-01")).toEqual(["b", "c"]);
    expect(keys("2026-10-02", null)).toEqual(["b", "c"]);
    expect(keys(null, "2026-10-14")).toEqual(["a"]);
    expect(keys(null, null)).toEqual(["a", "b", "c"]);
    expect(keys("2026-12-01", null)).toEqual([]);
  });
});
