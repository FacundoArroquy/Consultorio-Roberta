type WithExchanges = {
  exchanges_distribution: string | null;
  exchanges_document_id: string | null;
  plan_date: string;
  version_number: number;
};

/** Una versión de plan aparece en Intercambios solo si tiene distribución (texto o archivo). */
export function hasExchanges(version: WithExchanges) {
  return Boolean(
    version.exchanges_distribution?.trim() || version.exchanges_document_id,
  );
}

/** Más reciente primero; a igual fecha, la versión mayor. */
export function sortExchanges<T extends WithExchanges>(versions: readonly T[]) {
  return versions
    .filter(hasExchanges)
    .sort(
      (a, b) =>
        b.plan_date.localeCompare(a.plan_date) ||
        b.version_number - a.version_number,
    );
}
