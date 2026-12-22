export function bmi(weight: string | undefined, meters: string | undefined) {
  const w = Number(weight);
  const h = Number(meters);
  return w > 0 && h > 0 ? (w / (h * h)).toFixed(1) : "";
}

export function age(birth: string, today = new Date()) {
  const [year, month, day] = birth.split("-").map(Number);
  if (!year || !month || !day) return null;
  let years = today.getFullYear() - year;
  const months = today.getMonth() + 1 - month;
  if (months < 0 || (months === 0 && today.getDate() < day)) years--;
  return years;
}

export function shortDate(iso: string | undefined) {
  const parts = (iso ?? "").split("-");
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : "—";
}

/** Cambio de peso respecto del último control anterior con peso cargado. */
export function weightChanges(weights: readonly (string | undefined)[]) {
  let previous: number | null = null;
  return weights.map((value) => {
    const weight = Number(value);
    if (!(weight > 0)) return "";
    const change = previous === null ? "" : (weight - previous).toFixed(1);
    previous = weight;
    return Number(change) > 0 ? `+${change}` : change;
  });
}
