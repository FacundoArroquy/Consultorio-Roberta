import { describe, expect, test } from "vitest";
import { formatDate, formatDateTime, formatTime, toLocalDate } from "./dates";

describe("fechas de Buenos Aires", () => {
  test("conserva la fecha civil recibida de Postgres", () => {
    expect(toLocalDate("2024-02-29")).toBe("2024-02-29");
    expect(formatDate("2026-03-15")).toBe("15/03/2026");
    expect(formatDateTime("2026-03-15")).toBe("—");
  });

  test("convierte el día si el instante UTC cae antes de la medianoche local", () => {
    const instant = "2026-03-15T02:30:00.123456Z";
    expect(toLocalDate(instant)).toBe("2026-03-14");
    expect(formatDateTime(instant)).toBe("14/03/2026 23:30");
    expect(formatTime(new Date(instant))).toBe("23:30 h");
  });

  test("acepta timestamps de Postgres y representa la medianoche en formato de 24 h", () => {
    expect(formatDateTime("2026-03-15 03:00:00+00")).toBe("15/03/2026 00:00");
    expect(formatDateTime("2026-03-15T11:00:00-02:00")).toBe(
      "15/03/2026 10:00",
    );
  });

  test.each([
    null,
    undefined,
    "",
    "2026-02-29",
    "2026-02-30T10:00:00Z",
    "2026-03-15T10:00",
    new Date(NaN),
  ])("muestra — para %s", (value) => {
    expect(formatDate(value)).toBe("—");
    expect(formatTime(value)).toBe("—");
  });
});
