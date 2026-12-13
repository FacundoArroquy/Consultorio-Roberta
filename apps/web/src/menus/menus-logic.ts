export const DAYS = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

export const MEALS = [
  ["desayuno", "Desayuno"],
  ["almuerzo", "Almuerzo"],
  ["merienda", "Merienda"],
  ["cena", "Cena"],
  ["colacion", "Colación"],
] as const;

export type Cell = {
  preparation: string | null;
  ingredients: string | null;
  notes: string | null;
};

export const cellKey = (day: number, meal: string) => `${day}:${meal}`;

/**
 * Texto visible de una celda. En un menú complementario (sin cantidades) no se muestran
 * ingredientes ni notas, que son donde se anotan las cantidades: solo la preparación.
 */
export function cellLines(cell: Cell | undefined, hideQuantities: boolean) {
  if (!cell) return [];
  const lines = [cell.preparation];
  if (!hideQuantities) lines.push(cell.ingredients, cell.notes);
  return lines.filter((line): line is string => Boolean(line?.trim()));
}

export const isEmptyCell = (cell: Cell) =>
  ![cell.preparation, cell.ingredients, cell.notes].some((value) =>
    value?.trim(),
  );
