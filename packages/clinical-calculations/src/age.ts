export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/** Edad en años cumplidos entre dos fechas civiles ISO. */
export function ageOnDate(
  birthDate: string | null,
  referenceDate: string,
): number | null {
  if (
    !birthDate ||
    !isCalendarDate(birthDate) ||
    !isCalendarDate(referenceDate) ||
    birthDate > referenceDate
  ) {
    return null;
  }
  const years =
    Number(referenceDate.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return years - Number(referenceDate.slice(5) < birthDate.slice(5));
}
