import { FormValidationError, optionalText } from "./clinical-text-form";

export function localNumeric(value: number | null | undefined) {
  return value == null ? "" : String(value).replace(".", ",");
}

export function readNumeric(
  form: FormData,
  name: string,
  label: string,
  options: {
    integer?: boolean;
    allowZero?: boolean;
    max?: number;
  } = {},
): string | null {
  const text = optionalText(form, name);
  if (text === null) return null;
  const number = Number(text.replace(",", "."));
  if (
    !/^\d+(?:[.,]\d+)?$/.test(text) ||
    !Number.isFinite(number) ||
    (!options.allowZero && number === 0) ||
    (options.integer && (!Number.isInteger(number) || number > 2147483647)) ||
    (options.max !== undefined && number > options.max)
  ) {
    throw new FormValidationError(`Revisá el valor de ${label}.`);
  }
  return text.replace(",", ".");
}
