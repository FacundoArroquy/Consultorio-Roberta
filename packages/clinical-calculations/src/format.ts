export const MISSING_VALUE = "—";

const significant = new Intl.NumberFormat("es-AR", {
  maximumSignificantDigits: 21,
});

const decimals = {
  peso: 1,
  talla: 1,
  perimetro: 1,
  pliegue: 1,
  imc: 1,
  icc: 2,
  variacionPorcentual: 2,
  numero: undefined,
  composicionKg: undefined,
  laboratorio: undefined,
  porcentaje: undefined,
  puntosPorcentuales: undefined,
} as const;

export type ClinicalMagnitude = keyof typeof decimals;

const exactFormatters = new Map<number, Intl.NumberFormat>();
const composition = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 2,
});

function withDecimals(digits: number): Intl.NumberFormat {
  const cached = exactFormatters.get(digits);
  if (cached) return cached;
  const formatter = new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  exactFormatters.set(digits, formatter);
  return formatter;
}

/**
 * Formatea datos para mostrar. Un porcentaje se recibe en la escala del informe
 * (5.88 representa 5,88 %). El laboratorio puede indicar la escala cargada.
 */
export function formatClinical(
  value: number | null | undefined,
  magnitude: ClinicalMagnitude = "numero",
  { unit, reportDecimals }: { unit?: string; reportDecimals?: number } = {},
): string {
  if (value == null || !Number.isFinite(value)) return MISSING_VALUE;

  const digits =
    magnitude === "laboratorio" ? reportDecimals : decimals[magnitude];
  if (
    digits !== undefined &&
    (!Number.isInteger(digits) || digits < 0 || digits > 100)
  ) {
    return MISSING_VALUE;
  }

  const formatter =
    digits !== undefined
      ? withDecimals(digits)
      : magnitude === "composicionKg"
        ? composition
        : significant;

  const defaultUnit =
    magnitude === "porcentaje" || magnitude === "variacionPorcentual"
      ? "%"
      : magnitude === "puntosPorcentuales"
        ? "pp"
        : "";
  const suffix = unit ?? defaultUnit;
  const amount = formatter.format(value === 0 ? 0 : value).replace("-", "−");
  return suffix ? `${amount} ${suffix}` : amount;
}
