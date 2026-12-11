import { MISSING_VALUE } from "@nutrifree/clinical-calculations";

export const CONSULTORIO_TIME_ZONE = "America/Argentina/Buenos_Aires";

const calendarDate = /^\d{4}-\d{2}-\d{2}$/;
const timestamp =
  /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:[0-5]\d(?::[0-5]\d(?:\.\d+)?)?)(Z|[+-]\d{2}(?::?\d{2})?)$/;

const localDay = new Intl.DateTimeFormat("es-AR", {
  timeZone: CONSULTORIO_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const localTime = new Intl.DateTimeFormat("es-AR", {
  timeZone: CONSULTORIO_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

type DateValue = Date | string | null | undefined;

function isCalendarDate(value: string) {
  if (!calendarDate.test(value) || value.startsWith("0000")) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function asInstant(value: DateValue): Date | null {
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value : null;
  }
  if (typeof value !== "string") return null;
  const parts = timestamp.exec(value);
  if (!parts) return null;

  const [, day, time, zone] = parts;
  if (!isCalendarDate(day) || Number(time.slice(0, 2)) >= 24) return null;
  const offset = zone.length === 3 ? `${zone}:00` : zone;
  const instant = new Date(`${day}T${time}${offset}`);
  return Number.isFinite(instant.getTime()) ? instant : null;
}

/** Fecha civil ISO en Buenos Aires. Una fecha SQL sin hora conserva el día. */
export function toLocalDate(value: DateValue): string | null {
  if (typeof value === "string" && isCalendarDate(value)) return value;
  const instant = asInstant(value);
  if (!instant) return null;

  const { year, month, day } = Object.fromEntries(
    localDay.formatToParts(instant).map(({ type, value }) => [type, value]),
  );
  return `${year.padStart(4, "0")}-${month}-${day}`;
}

export function formatDate(value: DateValue): string {
  const day = toLocalDate(value);
  return day ? day.split("-").reverse().join("/") : MISSING_VALUE;
}

export function formatDateTime(value: DateValue): string {
  const instant = asInstant(value);
  return instant
    ? `${formatDate(instant)} ${localTime.format(instant)}`
    : MISSING_VALUE;
}

export function formatTime(value: DateValue): string {
  const instant = asInstant(value);
  return instant ? `${localTime.format(instant)} h` : MISSING_VALUE;
}
