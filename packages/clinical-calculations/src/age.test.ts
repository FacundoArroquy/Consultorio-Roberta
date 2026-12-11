import { expect, test } from "vitest";
import { ageOnDate } from "./age";

test("CALC-018 calcula años cumplidos antes y después del cumpleaños", () => {
  expect(ageOnDate("2008-12-12", "2026-12-11")).toBe(17);
  expect(ageOnDate("2008-12-12", "2026-12-12")).toBe(18);
});

test("cumple años el 1 de marzo si nació un 29 de febrero", () => {
  expect(ageOnDate("2000-02-29", "2025-02-28")).toBe(24);
  expect(ageOnDate("2000-02-29", "2025-03-01")).toBe(25);
});

test("deja vacío el resultado de fechas inválidas o futuras", () => {
  expect(ageOnDate("2001-02-29", "2026-12-11")).toBeNull();
  expect(ageOnDate("2027-01-01", "2026-12-11")).toBeNull();
  expect(ageOnDate("2026-12-11", "2026-12-11")).toBe(0);
});
