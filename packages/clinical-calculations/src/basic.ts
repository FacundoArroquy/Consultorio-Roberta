import { ageOnDate, isCalendarDate } from "./age";

export type CalculationError =
  | "ZERO_DENOMINATOR"
  | "NEGATIVE_VALUE"
  | "UNIT_INCOMPATIBLE"
  | "METHOD_NOT_APPROVED"
  | "INCOMPATIBLE_SERIES"
  | "OUT_OF_RANGE";

export type CalculationResult<Method extends string = string> =
  | { ok: true; value: number | null; methodId: Method; version: "v1" }
  | { ok: false; value: null; error: CalculationError };

export type Measurement = { value: number | null; unit: string };
type Input = Measurement | null | undefined;
export type SeriesMeasurement = Measurement & {
  indicator: string;
  methodId: string;
  version: string;
};

function result<Method extends string>(
  methodId: Method,
  value: number | null,
): CalculationResult<Method> {
  return {
    ok: true,
    value: value !== null && Number.isFinite(value) ? value : null,
    methodId,
    version: "v1",
  };
}

function invalid(error: CalculationError) {
  return { ok: false, value: null, error } as const;
}

function calculate<Method extends string>(
  methodId: Method,
  inputs: [Input, string][],
  operation: (values: number[]) => number | ReturnType<typeof invalid>,
): CalculationResult<Method> {
  const values: number[] = [];
  for (const [input, unit] of inputs) {
    if (input?.value == null || !Number.isFinite(input.value))
      return result(methodId, null);
    if (input.unit !== unit) return invalid("UNIT_INCOMPATIBLE");
    if (input.value < 0) return invalid("NEGATIVE_VALUE");
    values.push(input.value);
  }
  const calculated = operation(values);
  return typeof calculated === "number"
    ? result(methodId, calculated)
    : calculated;
}

function divide(numerator: number, denominator: number) {
  return denominator === 0
    ? invalid("ZERO_DENOMINATOR")
    : numerator / denominator;
}

export function imc(weight: Input, height: Input) {
  return calculate(
    "imc",
    [
      [weight, "kg"],
      [height, "cm"],
    ],
    ([kg, cm]) =>
      kg === 0 ? invalid("OUT_OF_RANGE") : divide(kg, (cm / 100) ** 2),
  );
}

export function icc(waist: Input, hip: Input) {
  return calculate(
    "icc",
    [
      [waist, "cm"],
      [hip, "cm"],
    ],
    ([w, h]) => divide(w, h),
  );
}

type SeriesInput = SeriesMeasurement | null | undefined;

function delta(
  method: "delta_abs" | "delta_pct" | "delta_pp",
  current: SeriesInput,
  reference: SeriesInput,
) {
  if (current?.value == null || reference?.value == null)
    return result(method, null);
  if (
    current.indicator !== reference.indicator ||
    current.unit !== reference.unit ||
    current.methodId !== reference.methodId ||
    current.version !== reference.version
  )
    return invalid("INCOMPATIBLE_SERIES");
  if (method === "delta_pct" && current.unit === "%")
    return invalid("UNIT_INCOMPATIBLE");
  const unit = method === "delta_pp" ? "%" : current.unit;
  return calculate(
    method,
    [
      [current, unit],
      [reference, unit],
    ],
    ([value, baseline]) =>
      method === "delta_pct"
        ? divide(100 * (value - baseline), baseline)
        : value - baseline,
  );
}

export const delta_abs = (current: SeriesInput, reference: SeriesInput) =>
  delta("delta_abs", current, reference);
export const delta_pct = (current: SeriesInput, reference: SeriesInput) =>
  delta("delta_pct", current, reference);
export const delta_pp = (current: SeriesInput, reference: SeriesInput) =>
  delta("delta_pp", current, reference);

export function distancia_objetivo(current: Input, target: Input) {
  const unit = current?.unit ?? "";
  return calculate(
    "distancia_objetivo",
    [
      [current, unit],
      [target, unit],
    ],
    ([value, goal]) => value - goal,
  );
}

export function omron_masa_grasa_kg(weight: Input, fatPercent: Input) {
  return calculate(
    "omron_masa_grasa_kg",
    [
      [weight, "kg"],
      [fatPercent, "%"],
    ],
    ([kg, percent]) =>
      percent > 100 ? invalid("OUT_OF_RANGE") : (kg * percent) / 100,
  );
}

export function omron_masa_libre_grasa_kg(weight: Input, fatPercent: Input) {
  const fat = omron_masa_grasa_kg(weight, fatPercent);
  if (!fat.ok) return fat;
  return calculate(
    "omron_masa_libre_grasa_kg",
    [
      [weight, "kg"],
      [{ value: fat.value, unit: "kg" }, "kg"],
    ],
    ([kg, fatKg]) => kg - fatKg,
  );
}

export function omron_masa_muscular_kg() {
  return invalid("METHOD_NOT_APPROVED");
}

export function macro_g_kg(grams: Input, referenceWeight: Input) {
  return calculate(
    "macro_g_kg",
    [
      [grams, "g/día"],
      [referenceWeight, "kg"],
    ],
    ([g, kg]) => divide(g, kg),
  );
}

const energyFactors = new Map([
  ["proteina", 4],
  ["hidratos_disponibles", 4],
  ["grasas", 9],
]);

export function energia_nutriente_kcal(grams: Input, nutrient: string) {
  const factor = energyFactors.get(nutrient);
  if (factor === undefined) return result("energia_nutriente_kcal", null);
  return calculate(
    "energia_nutriente_kcal",
    [[grams, "g/día"]],
    ([g]) => g * factor,
  );
}

export function pct_energetico(nutrientEnergy: Input, totalEnergy: Input) {
  return calculate(
    "pct_energetico",
    [
      [nutrientEnergy, "kcal/día"],
      [totalEnergy, "kcal/día"],
    ],
    ([energy, total]) => divide(100 * energy, total),
  );
}

export function edad_en_fecha(
  birthDate: string | null,
  referenceDate: string | null,
) {
  return result(
    "edad_en_fecha",
    referenceDate ? ageOnDate(birthDate, referenceDate) : null,
  );
}

export function dias_entre_controles(
  first: string | null,
  last: string | null,
) {
  if (!first || !last || !isCalendarDate(first) || !isCalendarDate(last))
    return result("dias_entre_controles", null);
  const days = (Date.parse(last) - Date.parse(first)) / 86_400_000;
  return result("dias_entre_controles", days);
}
