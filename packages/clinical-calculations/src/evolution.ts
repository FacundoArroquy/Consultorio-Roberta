import {
  delta_abs,
  delta_pct,
  delta_pp,
  dias_entre_controles,
  distancia_objetivo,
} from "./basic";

export type EvolutionReading = {
  key: string;
  /** Fecha civil ISO (AAAA-MM-DD) del valor. */
  date: string;
  value: number | null;
  /** Equipo o método. Solo se comparan valores con el mismo método. */
  method?: string;
};

export type EvolutionReference =
  { mode: "inicial" } | { mode: "anterior" } | { mode: "elegida"; key: string };

export type EvolutionSummary = {
  initial: EvolutionReading | null;
  latest: EvolutionReading | null;
  reference: EvolutionReading | null;
  delta: number | null;
  deltaKind: "abs" | "pp";
  deltaPct: number | null;
  days: number | null;
};

/** Elimina el ruido binario de una resta (4,399999… → 4,4) sin redondear la magnitud clínica. */
function tidy(value: number | null) {
  return value === null ? null : Math.round(value * 1e9) / 1e9;
}

function hasValue(
  reading: EvolutionReading,
): reading is EvolutionReading & { value: number } {
  return reading.value !== null && Number.isFinite(reading.value);
}

/**
 * Valores válidos en orden cronológico. Si el método cambió con el tiempo,
 * se conserva solo el del último valor para no comparar equipos distintos.
 */
export function validReadings(readings: readonly EvolutionReading[]) {
  const valid = readings
    .filter(hasValue)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const method = valid.at(-1)?.method;
  return valid.filter((reading) => reading.method === method);
}

export function summarizeEvolution(
  indicator: { id: string; unit: string },
  readings: readonly EvolutionReading[],
  choice: EvolutionReference,
): EvolutionSummary {
  const valid = validReadings(readings);
  const initial = valid[0] ?? null;
  const latest = valid.at(-1) ?? null;
  const reference =
    choice.mode === "inicial"
      ? initial
      : choice.mode === "anterior"
        ? (valid.at(-2) ?? null)
        : (valid.find(({ key }) => key === choice.key) ?? null);

  const summary: EvolutionSummary = {
    initial,
    latest,
    reference,
    delta: null,
    deltaKind: indicator.unit === "%" ? "pp" : "abs",
    deltaPct: null,
    days: null,
  };
  if (!latest || !reference || reference.key === latest.key) return summary;

  const series = (reading: EvolutionReading) => ({
    value: reading.value,
    unit: indicator.unit,
    indicator: indicator.id,
    methodId: reading.method ?? indicator.id,
    version: "v1",
  });
  const [current, baseline] = [series(latest), series(reference)];
  summary.delta = tidy(
    summary.deltaKind === "pp"
      ? delta_pp(current, baseline).value
      : delta_abs(current, baseline).value,
  );
  summary.deltaPct =
    summary.deltaKind === "pp" ? null : delta_pct(current, baseline).value;
  summary.days = dias_entre_controles(reference.date, latest.date).value;
  return summary;
}

/** Sin objetivo, con objetivo cualitativo o con rango no hay distancia (pendiente P3). */
export function goalDistance(
  latest: EvolutionReading | null,
  unit: string,
  goal: { target: number | null; unit: string } | null,
) {
  if (!latest || !goal || goal.target === null) return null;
  return tidy(
    distancia_objetivo(
      { value: latest.value, unit },
      { value: goal.target, unit: goal.unit },
    ).value,
  );
}

export function filterByDateRange<Row extends { date: string }>(
  rows: readonly Row[],
  from: string | null,
  to: string | null,
) {
  return rows.filter(
    (row) => (!from || row.date >= from) && (!to || row.date <= to),
  );
}
