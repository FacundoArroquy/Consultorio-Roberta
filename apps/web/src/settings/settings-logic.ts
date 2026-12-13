export type WorkingHours = Record<
  string,
  { open: string; close: string } | null
>;

export const WEEKDAYS = [
  ["1", "Lunes"],
  ["2", "Martes"],
  ["3", "Miércoles"],
  ["4", "Jueves"],
  ["5", "Viernes"],
  ["6", "Sábado"],
  ["7", "Domingo"],
] as const;

export const roleLabels = {
  admin: "Administración",
  nutricionista: "Nutricionista",
  administrativo: "Secretaría",
} as const;

/** Lee el jsonb guardado tolerando datos viejos o mal formados. */
export function readWorkingHours(value: unknown): WorkingHours {
  const source =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const hours: WorkingHours = {};
  for (const [day] of WEEKDAYS) {
    const entry = source[day];
    const open = (entry as { open?: unknown } | null)?.open;
    const close = (entry as { close?: unknown } | null)?.close;
    hours[day] =
      typeof open === "string" && typeof close === "string"
        ? { open, close }
        : null;
  }
  return hours;
}

/** Devuelve el mensaje de error de un horario inválido, o null si está bien. */
export function validateWorkingHours(hours: WorkingHours) {
  for (const [day, label] of WEEKDAYS) {
    const entry = hours[day];
    if (entry && (!entry.open || !entry.close || entry.close <= entry.open))
      return `${label}: la hora de cierre tiene que ser posterior a la de apertura.`;
  }
  return null;
}

/** Duración válida de un turno en minutos (1 a 480), o null. */
export function parseMinutes(raw: string) {
  const value = Number(raw.trim());
  return Number.isInteger(value) && value >= 5 && value <= 480 ? value : null;
}

/** La administradora no puede quitarse su propio rol ni desactivarse. */
export function canChangeMember(memberUserId: string, currentUserId: string) {
  return memberUserId !== currentUserId;
}

/** JSON opcional de un campo de texto: null si está vacío, undefined si no es válido. */
export function parseJsonField(raw: string | null) {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null
      ? (value as never)
      : undefined;
  } catch {
    return undefined;
  }
}
