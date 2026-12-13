import {
  Button,
  Card,
  Select,
  formatClinical,
  formatDate,
} from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { useState } from "react";
import { buildRows, cellDelta, chronological } from "./comparison-data";
import type { Reference } from "./comparison-data";

export function Comparison({
  assessments,
  measurements,
  results,
  selectedId,
  onEdit,
}: {
  assessments: Tables<"anthropometry_assessments">[];
  measurements: Tables<"anthropometry_measurements">[];
  results: Tables<"anthropometry_results">[];
  selectedId: string;
  onEdit: (id: string) => void;
}) {
  const [mode, setMode] = useState<"inicial" | "anterior" | "elegida">(
    "inicial",
  );
  const [chosen, setChosen] = useState("");
  const ordered = chronological(assessments);
  if (!ordered.length)
    return (
      <Card>
        <h3 className="text-h3 font-bold">Comparación de evaluaciones</h3>
        <p className="mt-2">
          Todavía no hay evaluaciones. Cargá la primera en el formulario.
        </p>
      </Card>
    );
  const reference: Reference =
    mode === "elegida" ? { mode, id: chosen || ordered[0].id } : { mode };
  const rows = buildRows(ordered, measurements, results);

  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h3 className="text-h3 font-bold">Comparación de evaluaciones</h3>
        <div className="flex flex-wrap items-end gap-3">
          <Select
            label="Comparar contra"
            value={mode}
            onChange={(event) =>
              setMode(event.target.value as "inicial" | "anterior" | "elegida")
            }
          >
            <option value="inicial">Evaluación inicial</option>
            <option value="anterior">Evaluación anterior</option>
            <option value="elegida">Evaluación elegida</option>
          </Select>
          {mode === "elegida" && (
            <Select
              label="Evaluación de referencia"
              value={reference.mode === "elegida" ? reference.id : ""}
              onChange={(event) => setChosen(event.target.value)}
            >
              {ordered.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {formatDate(entry.assessed_on)}
                </option>
              ))}
            </Select>
          )}
        </div>
      </div>
      <div
        role="region"
        aria-label="Tabla comparativa de antropometría"
        tabIndex={0}
        className="mt-3 overflow-x-auto rounded-card border border-nf-linea focus-visible:outline"
      >
        <table className="w-full min-w-[56rem] border-collapse">
          <caption className="sr-only">
            Mediciones y resultados por evaluación, con variación contra la
            referencia elegida
          </caption>
          <thead className="bg-nf-crema">
            <tr>
              <th
                scope="col"
                className="sticky left-0 min-w-48 bg-nf-crema p-3 text-left"
              >
                Indicador
              </th>
              {ordered.map((entry) => (
                <th
                  key={entry.id}
                  scope="col"
                  className="min-w-40 p-3 text-left align-top"
                >
                  <div className="font-bold">
                    {formatDate(entry.assessed_on)}
                  </div>
                  <div className="text-small font-normal text-nf-gris-texto">
                    Evaluación {entry.evaluation_number ?? "—"} ·{" "}
                    {entry.status === "finalizada" ? "finalizada" : "borrador"}
                  </div>
                  <Button
                    variant="secondary"
                    aria-pressed={entry.id === selectedId}
                    aria-label={`Editar evaluación del ${formatDate(entry.assessed_on)}`}
                    onClick={() => onEdit(entry.id)}
                  >
                    {entry.status === "finalizada" ? "Ver" : "Editar"}
                  </Button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-nf-linea">
                <th
                  scope="row"
                  className="sticky left-0 bg-nf-blanco p-3 text-left font-normal"
                >
                  {row.label}
                  {row.unit && (
                    <span className="text-small text-nf-gris-texto">
                      {" "}
                      ({row.unit})
                    </span>
                  )}
                </th>
                {ordered.map((entry, index) => {
                  const value = row.values.get(entry.id) ?? null;
                  const delta = cellDelta(row, ordered, index, reference);
                  return (
                    <td key={entry.id} className="p-3 align-top">
                      {formatClinical(value, row.magnitude)}
                      {delta && delta.abs !== null && (
                        <div className="text-small text-nf-gris-texto">
                          Δ {signed(delta.abs, row.magnitude)}
                          {delta.pp ? " pp" : ""}
                          {delta.pct !== null &&
                            ` · ${signed(delta.pct, "variacionPorcentual")} %`}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-small text-nf-gris-texto">
        Cada método de composición tiene su propia fila: no se combinan métodos
        distintos en una misma serie.
      </p>
    </Card>
  );
}

function signed(
  value: number,
  magnitude: Parameters<typeof formatClinical>[1],
) {
  const text = formatClinical(value, magnitude);
  return value > 0 ? `+${text}` : text;
}
