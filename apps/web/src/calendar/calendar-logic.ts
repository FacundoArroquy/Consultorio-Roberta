/** Argentina no tiene horario de verano: el consultorio trabaja siempre en UTC-3. */
const OFFSET = "-03:00";
const ZONE = "America/Argentina/Buenos_Aires";

export type View = "dia" | "semana" | "mes";

const DAY_MS = 86_400_000;

function toUtcDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`);
}
const toIso = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(iso: string, days: number) {
  return toIso(new Date(toUtcDate(iso).getTime() + days * DAY_MS));
}

/** Lunes de la semana que contiene la fecha. */
export function startOfWeek(iso: string) {
  const day = toUtcDate(iso).getUTCDay();
  return addDays(iso, -((day + 6) % 7));
}

export function addMonths(iso: string, months: number) {
  const date = toUtcDate(`${iso.slice(0, 8)}01`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return toIso(date);
}

/** Días que se muestran: 1 (día), 7 (semana) o las semanas completas del mes. */
export function visibleDays(view: View, anchor: string) {
  if (view === "dia") return [anchor];
  if (view === "semana") {
    const start = startOfWeek(anchor);
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  }
  const first = `${anchor.slice(0, 8)}01`;
  const start = startOfWeek(first);
  const next = addMonths(first, 1);
  const days: string[] = [];
  for (
    let day = start;
    day < next || days.length % 7 !== 0;
    day = addDays(day, 1)
  )
    days.push(day);
  return days;
}

export function shift(view: View, anchor: string, direction: 1 | -1) {
  if (view === "dia") return addDays(anchor, direction);
  if (view === "semana") return addDays(anchor, 7 * direction);
  return addMonths(anchor, direction);
}

/** Instante ISO a partir de fecha y hora locales del consultorio. */
export function toInstant(date: string, time: string) {
  return new Date(`${date}T${time}:00${OFFSET}`).toISOString();
}

export function partsOf(instant: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${hour}:${get("minute")}`,
  };
}

export function addMinutes(time: string, minutes: number) {
  const [hours = 0, mins = 0] = time.split(":").map(Number);
  const total = Math.min(hours * 60 + mins + minutes, 23 * 60 + 59);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function arDate(iso: string) {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

/** Texto para copiar y pegar; no se envía nada automáticamente. */
export function confirmationText(instant: string) {
  const { date, time } = partsOf(instant);
  return `Hola, te confirmo el turno del ${arDate(date)} a las ${time} h.`;
}

export function overlapMessage(start: string, end: string) {
  return `Ese horario se superpone con otro turno (${partsOf(start).time} a ${partsOf(end).time} h). Elegí otro horario.`;
}

export const typeLabels: Record<string, string> = {
  primera: "Primera consulta",
  control: "Control",
  antropometria: "Antropometría",
  combinada: "Combinada",
  otro: "Otro",
};

export const statusLabels: Record<string, string> = {
  programado: "Programado",
  confirmado: "Confirmado",
  realizado: "Realizado",
  ausente: "Ausente",
  cancelado: "Cancelado",
};
