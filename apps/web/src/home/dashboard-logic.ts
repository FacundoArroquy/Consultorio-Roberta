import { addDays, addMonths, startOfWeek } from "../calendar/calendar-logic";

export type Period = "hoy" | "semana" | "mes" | "rango";

/** Rango de fechas inclusivo (AAAA-MM-DD) para el filtro de período. */
export function periodRange(
  period: Period,
  today: string,
  custom?: { from: string; to: string },
) {
  if (period === "hoy") return { from: today, to: today };
  if (period === "semana") {
    const from = startOfWeek(today);
    return { from, to: addDays(from, 6) };
  }
  if (period === "mes") {
    const from = `${today.slice(0, 8)}01`;
    return { from, to: addDays(addMonths(from, 1), -1) };
  }
  return custom?.from && custom.to && custom.from <= custom.to
    ? custom
    : { from: today, to: today };
}

/** Cuenta por estado sin promediar nada entre pacientes. */
export function countBy<T>(rows: readonly T[], key: (row: T) => string | null) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = key(row);
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}
