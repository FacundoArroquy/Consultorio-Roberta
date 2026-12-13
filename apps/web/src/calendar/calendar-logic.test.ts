import { describe, expect, it } from "vitest";
import {
  addMinutes,
  confirmationText,
  overlapMessage,
  partsOf,
  shift,
  startOfWeek,
  toInstant,
  visibleDays,
} from "./calendar-logic";

describe("calendario", () => {
  it("la semana empieza el lunes", () => {
    expect(startOfWeek("2026-12-13")).toBe("2026-12-07"); // domingo
    expect(startOfWeek("2026-12-14")).toBe("2026-12-14"); // lunes
    expect(visibleDays("semana", "2026-12-16")).toHaveLength(7);
  });

  it("el mes muestra semanas completas", () => {
    const days = visibleDays("mes", "2026-12-13");
    expect(days.length % 7).toBe(0);
    expect(days[0]).toBe("2026-11-30");
    expect(days.at(-1)).toBe("2027-01-03");
  });

  it("navega por día, semana y mes", () => {
    expect(shift("dia", "2026-12-31", 1)).toBe("2027-01-01");
    expect(shift("semana", "2026-12-13", -1)).toBe("2026-12-06");
    expect(shift("mes", "2026-12-13", 1)).toBe("2027-01-01");
  });

  it("convierte entre hora del consultorio e instante", () => {
    const instant = toInstant("2026-03-15", "10:00");
    expect(instant).toBe("2026-03-15T13:00:00.000Z");
    expect(partsOf(instant)).toEqual({ date: "2026-03-15", time: "10:00" });
    expect(partsOf("2026-03-16T02:30:00Z").date).toBe("2026-03-15");
  });

  it("arma los textos para el paciente", () => {
    expect(confirmationText("2026-03-15T13:00:00Z")).toBe(
      "Hola, te confirmo el turno del 15/03/2026 a las 10:00 h.",
    );
    expect(
      overlapMessage("2026-03-15T13:00:00Z", "2026-03-15T13:45:00Z"),
    ).toContain("10:00 a 10:45 h");
    expect(addMinutes("10:00", 45)).toBe("10:45");
  });
});
