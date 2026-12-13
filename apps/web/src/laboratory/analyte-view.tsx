import { Button, Card, formatDate } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";
import { buildSeries, buildTable, showNumber, studyColumns } from "./lab-data";
import type { SeriesPoint } from "./lab-data";

const tick = { fill: "var(--color-nf-gris-texto)", fontSize: 12 };
const OUT_OF_RANGE = "Fuera de referencia del laboratorio";

export function AnalyteView({
  studies,
  results,
  analytes,
  patientName,
}: {
  studies: Tables<"laboratory_studies">[];
  results: Tables<"laboratory_results">[];
  analytes: Tables<"laboratory_analytes">[];
  patientName: string;
}) {
  const columns = studyColumns(studies, results);
  const rows = buildTable(analytes, results);
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const selected = rows.find((row) => row.analyte.id === selectedId)?.analyte;
  const series = selected ? buildSeries(selected, studies, results) : null;

  if (!rows.length) return null;

  async function exportPdf() {
    setBusy(true);
    setError(false);
    try {
      const { downloadLaboratoryPdf } = await import("./analyte-pdf");
      await downloadLaboratoryPdf({
        patientName,
        columns: columns.map((study) => formatDate(study.extracted_on)),
        rows: rows.map((row) => ({
          label: row.analyte.name,
          cells: columns.map((study) => {
            const cell = row.cells.get(study.id);
            return cell ? `${cell.text}${cell.outOfRange ? " *" : ""}` : "—";
          }),
        })),
      });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-h3 font-bold">Resultados por analito</h3>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => void exportPdf()}
        >
          {busy ? "Generando…" : "Exportar PDF comparativo"}
        </Button>
      </div>
      {error && <p role="alert">No pudimos generar el PDF. Probá de nuevo.</p>}
      <div
        role="region"
        aria-label="Tabla de analitos por fecha de extracción"
        tabIndex={0}
        className="overflow-x-auto rounded-card border border-nf-linea focus-visible:outline"
      >
        <table className="w-full min-w-[40rem] border-collapse">
          <caption className="sr-only">
            Resultados de laboratorio por analito y fecha de extracción
          </caption>
          <thead className="bg-nf-crema">
            <tr>
              <th
                scope="col"
                className="sticky left-0 min-w-48 bg-nf-crema p-3 text-left"
              >
                Analito
              </th>
              {columns.map((study) => (
                <th
                  key={study.id}
                  scope="col"
                  className="min-w-32 p-3 text-left align-top"
                >
                  {formatDate(study.extracted_on)}
                  {study.laboratory_name && (
                    <div className="text-small font-normal text-nf-gris-texto">
                      {study.laboratory_name}
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.analyte.id} className="border-t border-nf-linea">
                <th
                  scope="row"
                  className="sticky left-0 bg-nf-blanco p-3 text-left font-normal"
                >
                  <Button
                    variant="secondary"
                    aria-pressed={row.analyte.id === selectedId}
                    onClick={() => setSelectedId(row.analyte.id)}
                  >
                    {row.analyte.name}
                  </Button>
                  {row.units.length > 1 && (
                    <p className="mt-1 text-small text-nf-gris-texto">
                      Unidades distintas: {row.units.join(" y ")}
                    </p>
                  )}
                </th>
                {columns.map((study) => {
                  const cell = row.cells.get(study.id);
                  return (
                    <td key={study.id} className="p-3 align-top">
                      {cell ? (
                        <>
                          {cell.text}
                          {cell.outOfRange && (
                            <div className="flex items-center gap-1 text-small text-estado-error">
                              <TriangleAlert size={14} aria-hidden="true" />
                              {OUT_OF_RANGE}
                            </div>
                          )}
                        </>
                      ) : (
                        <span aria-label="sin dato">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <AnalyteChart
          name={selected.name}
          qualitative={selected.result_kind !== "numerico"}
          series={series}
        />
      )}
      {!selected && (
        <p className="text-small text-nf-gris-texto">
          Elegí un analito de la tabla para ver su gráfico.
        </p>
      )}
    </Card>
  );
}

function AnalyteChart({
  name,
  qualitative,
  series,
}: {
  name: string;
  qualitative: boolean;
  series: ReturnType<typeof buildSeries>;
}) {
  const [asTable, setAsTable] = useState(false);
  if (qualitative)
    return (
      <p className="text-small text-nf-gris-texto">
        {name} es un resultado cualitativo: se muestra solo en la tabla.
      </p>
    );
  if (!series)
    return (
      <p className="text-small text-nf-gris-texto">Sin datos para graficar.</p>
    );
  if (series.points.length < 2)
    return (
      <p className="text-small text-nf-gris-texto">
        Necesitás al menos dos estudios en {series.unit} para graficar {name}.
      </p>
    );

  const data = series.points.map((point) => ({
    ...point,
    label: formatDate(point.date),
  }));
  const bounds = [
    ...series.points.map((point) => point.value),
    ...(series.band
      ? [series.band.low, series.band.high].filter(
          (value): value is number => value !== null,
        )
      : []),
  ];
  const low = Math.min(...bounds);
  const high = Math.max(...bounds);
  const margin = Math.max((high - low) * 0.2, Math.abs(high) * 0.03, 0.5);
  const heading = `${name} (${series.unit})`;
  const summary = `Gráfico de líneas: ${heading}. ${series.points.length} estudios entre el ${formatDate(series.points[0].date)} y el ${formatDate(series.points.at(-1)?.date)}. Los mismos datos están en la tabla de arriba.`;

  return (
    <figure className="space-y-2">
      <figcaption>
        <h4 className="font-bold">{heading}</h4>
        {series.band && (
          <p className="text-small text-nf-gris-texto">
            La zona sombreada marca la referencia del laboratorio.
          </p>
        )}
        {series.bandChanged && (
          <p className="text-small text-nf-gris-texto">
            La referencia cambió entre estudios, por eso no se dibuja una banda.
          </p>
        )}
        {series.excluded > 0 && (
          <p className="text-small text-nf-gris-texto">
            Se muestran solo los resultados en {series.unit}; hay{" "}
            {series.excluded} en otra unidad que no se mezclan.
          </p>
        )}
        {series.points.some((point) => point.comparator) && (
          <p className="text-small text-nf-gris-texto">
            Los puntos huecos son resultados informados con «&lt;» o «&gt;»: no
            son un valor exacto.
          </p>
        )}
      </figcaption>
      <div role="img" aria-label={summary} className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            accessibilityLayer={false}
            margin={{ top: 12, right: 20, bottom: 8, left: 8 }}
          >
            <CartesianGrid stroke="var(--color-nf-linea)" vertical={false} />
            <XAxis dataKey="label" tick={tick} />
            <YAxis
              width={56}
              domain={[Math.max(0, low - margin), high + margin]}
              tick={tick}
              tickFormatter={(value: number) =>
                showNumber(Number(value.toFixed(2)))
              }
            />
            {series.band && (
              <ReferenceArea
                y1={series.band.low ?? 0}
                y2={series.band.high ?? high + margin}
                fill="var(--color-nf-lima)"
                fillOpacity={0.4}
                ifOverflow="extendDomain"
              />
            )}
            <Tooltip
              content={(props) => (
                <PointTooltip {...props} unit={series.unit} />
              )}
            />
            <Line
              dataKey="value"
              name={name}
              type="linear"
              stroke="var(--color-nf-verde-oscuro)"
              strokeWidth={2}
              isAnimationActive={false}
              dot={(props) => {
                const { cx, cy, payload, index } = props as {
                  cx: number;
                  cy: number;
                  payload: SeriesPoint;
                  index: number;
                };
                return (
                  <circle
                    key={index}
                    cx={cx}
                    cy={cy}
                    r={5}
                    fill={
                      payload.comparator
                        ? "var(--color-nf-blanco)"
                        : "var(--color-nf-verde-oscuro)"
                    }
                    stroke={
                      payload.outOfRange
                        ? "var(--color-estado-error)"
                        : "var(--color-nf-verde-oscuro)"
                    }
                    strokeWidth={payload.outOfRange ? 3 : 2}
                  />
                );
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <Button
        variant="secondary"
        aria-expanded={asTable}
        onClick={() => setAsTable((open) => !open)}
      >
        {asTable ? "Ocultar tabla" : "Ver como tabla"}
      </Button>
      {asTable && (
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{heading}: valores por estudio</caption>
          <thead className="bg-nf-crema">
            <tr>
              <th scope="col" className="p-2">
                Fecha
              </th>
              <th scope="col" className="p-2">
                Valor ({series.unit})
              </th>
              <th scope="col" className="p-2">
                Laboratorio
              </th>
            </tr>
          </thead>
          <tbody>
            {series.points.map((point) => (
              <tr key={point.key} className="border-t border-nf-linea">
                <td className="p-2">{formatDate(point.date)}</td>
                <td className="p-2">
                  {point.comparator ?? ""}
                  {showNumber(point.value)}
                  {point.outOfRange ? ` · ${OUT_OF_RANGE}` : ""}
                </td>
                <td className="p-2">{point.laboratory ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}

function PointTooltip({
  active,
  payload,
  unit,
}: TooltipContentProps & { unit: string }) {
  const point = payload?.[0]?.payload as SeriesPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="rounded-control border border-nf-linea bg-nf-blanco p-2 text-small text-nf-verde-oscuro shadow-lg">
      <p className="font-bold">{formatDate(point.date)}</p>
      <p>
        {point.comparator ?? ""}
        {showNumber(point.value)} {unit}
      </p>
      {point.laboratory && <p>{point.laboratory}</p>}
      {point.outOfRange && <p>{OUT_OF_RANGE}</p>}
    </div>
  );
}
