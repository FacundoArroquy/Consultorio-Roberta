export const UNITS = ["g", "ml", "unidad", "cda", "cdta", "taza"] as const;

export type IngredientRow = {
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
};

const number = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });

export const formatQuantity = (value: number) => number.format(value);

/** Factor de escala entre las porciones originales y las deseadas; null si no se puede calcular. */
export function scaleFactor(original: number | null, target: number) {
  if (!original || original <= 0 || !Number.isFinite(target) || target <= 0)
    return null;
  return target / original;
}

/** Escala solo las cantidades. No toca ni recalcula datos nutricionales. */
export function scaleIngredients(
  rows: readonly IngredientRow[],
  factor: number,
) {
  return rows.map((row) => ({
    ...row,
    quantity: row.quantity === null ? null : row.quantity * factor,
  }));
}

export function ingredientText(row: IngredientRow) {
  const amount =
    row.quantity === null
      ? ""
      : `${formatQuantity(row.quantity)} ${row.unit ?? ""} `;
  return `${amount}${row.name}${row.notes ? ` (${row.notes})` : ""}`
    .replace(/\s+/g, " ")
    .trim();
}

/** Valida y arma el JSON que recibe la RPC; null si una fila con cantidad no tiene unidad. */
export function toPayload(
  rows: readonly {
    name: string;
    quantity: string;
    unit: string;
    notes: string;
  }[],
) {
  const kept = rows.filter((row) => row.name.trim());
  for (const row of kept) {
    const quantity = row.quantity.trim().replace(",", ".");
    if (
      quantity &&
      (!Number.isFinite(Number(quantity)) || Number(quantity) < 0)
    )
      return null;
    if (quantity && !row.unit) return null;
  }
  return kept.map((row) => ({
    name: row.name.trim(),
    quantity: row.quantity.trim().replace(",", ".") || null,
    unit: row.unit || null,
    notes: row.notes.trim() || null,
  }));
}
