import type { CalculationResult, Measurement } from "./basic";

type Input = Measurement | null | undefined;

export type Skinfolds = Partial<
  Record<
    | "triceps"
    | "subescapular"
    | "supraespinal"
    | "abdominal"
    | "muslo_anterior"
    | "pantorrilla_medial"
    | "biceps"
    | "cresta_iliaca",
    Input
  >
>;

const sum6Sites = [
  "triceps",
  "subescapular",
  "supraespinal",
  "abdominal",
  "muslo_anterior",
  "pantorrilla_medial",
] as const;
const sum8Sites = [...sum6Sites, "biceps", "cresta_iliaca"] as const;

function ok<Method extends string>(
  methodId: Method,
  value: number | null,
): CalculationResult<Method> {
  return { ok: true, value, methodId, version: "v1" };
}

function sumSkinfolds<Method extends string>(
  methodId: Method,
  names: readonly (keyof Skinfolds)[],
  skinfolds: Skinfolds,
): CalculationResult<Method> {
  let total = 0;
  let missing = false;
  for (const name of names) {
    const input = skinfolds[name];
    if (input?.value == null || !Number.isFinite(input.value)) {
      missing = true;
      continue;
    }
    if (input.unit !== "mm")
      return { ok: false, value: null, error: "UNIT_INCOMPATIBLE" };
    if (input.value < 0)
      return { ok: false, value: null, error: "NEGATIVE_VALUE" };
    total += input.value;
  }
  // Si falta un pliegue no se calcula la sumatoria (nunca se completa con cero).
  return ok(methodId, missing ? null : total);
}

export function sum6_pliegues(skinfolds: Skinfolds) {
  return sumSkinfolds("sum6_pliegues", sum6Sites, skinfolds);
}

export function sum8_pliegues(skinfolds: Skinfolds) {
  return sumSkinfolds("sum8_pliegues", sum8Sites, skinfolds);
}

/** Nombres de los pliegues que faltan para la sumatoria pedida. */
export function missingSkinfolds(skinfolds: Skinfolds, eight: boolean) {
  return (eight ? sum8Sites : sum6Sites).filter(
    (name) => skinfolds[name]?.value == null,
  );
}

/** Perímetro corregido cm = perímetro cm − π × pliegue mm / 10. */
export function perimetro_corregido(
  perimeter: Input,
  skinfold: Input,
): CalculationResult<"perimetro_corregido"> {
  if (perimeter?.value == null || skinfold?.value == null)
    return ok("perimetro_corregido", null);
  if (perimeter.unit !== "cm" || skinfold.unit !== "mm")
    return { ok: false, value: null, error: "UNIT_INCOMPATIBLE" };
  if (perimeter.value < 0 || skinfold.value < 0)
    return { ok: false, value: null, error: "NEGATIVE_VALUE" };
  return ok(
    "perimetro_corregido",
    perimeter.value - (Math.PI * skinfold.value) / 10,
  );
}
