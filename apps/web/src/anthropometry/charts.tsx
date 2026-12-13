import {
  Button,
  Card,
  DataTable,
  Select,
  formatClinical,
  formatDate,
} from "@nutrifree/ui";
import type { ClinicalMagnitude } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { useId, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { buildRows, chronological } from "./comparison-data";
import type { ComparisonRow } from "./comparison-data";
import { sites } from "./sites";

const tick = { fill: "var(--color-nf-gris-texto)", fontSize: 12 };
const barColors = [
  "var(--color-nf-verde-oscuro)",
  "var(--color-nf-verde-700)",
  "var(--color-nf-terracota)",
  "var(--color-nf-gris-texto)",
];
const MIN_TEXT = "Necesitás al menos dos evaluaciones para comparar.";

type Assessments = Tables<"anthropometry_assessments">[];

export function AnthropometryCharts({
  assessments,
  measurements,
  results,
}: {
  assessments: Assessments;
  measurements: Tables<"anthropometry_measurements">[];
  results: Tables<"anthropometry_results">[];
}) {
  const ordered = chronological(assessments);
  const rows = buildRows(ordered, measurements, results);
  const row = (id: string) => rows.find((entry) => entry.id === id);
  const perimeters = rows.filter((entry) => entry.id.startsWith("perimetro_"));
  const masses = rows.filter((entry) => entry.method);
  const [perimeterId, setPerimeterId] = useState("");
  const [massId, setMassId] = useState("");
  const perimeter =
    perimeters.find((entry) => entry.id === perimeterId) ?? perimeters[0];
  const mass = masses.find((entry) => entry.id === massId) ?? masses[0];

  if (!ordered.length)
    return (
      <Card>
        <h3 className="text-h3 font-bold">Gráficos de antropometría</h3>
        <p className="mt-2">Todavía no hay evaluaciones para graficar.</p>
      </Card>
    );

  return (
    <div className="space-y-4">
      <h3 className="text-h3 font-bold">Gráficos de antropometría</h3>
      <div className="grid gap-4 lg:grid-cols-2">
        <Trend title="Σ6 pliegues" ordered={ordered} row={row("sum6")} />
        <Trend title="Σ8 pliegues" ordered={ordered} row={row("sum8")} />
        <Trend title="Peso" ordered={ordered} row={row("peso")} />
        <Trend
          title="ICC (cintura/cadera)"
          ordered={ordered}
          row={row("icc")}
        />
      </div>
      <SkinfoldBars ordered={ordered} rows={rows} />
      <div className="space-y-2">
        {perimeters.length > 0 && (
          <Select
            label="Perímetro a graficar"
            value={perimeter?.id}
            onChange={(event) => setPerimeterId(event.target.value)}
          >
            {perimeters.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </Select>
        )}
        <Trend title="Perímetro" ordered={ordered} row={perimeter} />
      </div>
      <div className="space-y-2">
        {masses.length > 0 && (
          <Select
            label="Masa y método a graficar"
            value={mass?.id}
            onChange={(event) => setMassId(event.target.value)}
          >
            {masses.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </Select>
        )}
        <Trend title="Masas por método" ordered={ordered} row={mass} />
      </div>
    </div>
  );
}

type Point = { key: string; date: string; value: number | null };

function Trend({
  title,
  ordered,
  row,
}: {
  title: string;
  ordered: Assessments;
  row: ComparisonRow | undefined;
}) {
  const [asTable, setAsTable] = useState(false);
  const tableId = useId();
  const magnitude: ClinicalMagnitude = row?.magnitude ?? "numero";
  const points: Point[] = row
    ? ordered.map((entry) => ({
        key: entry.id,
        date: entry.assessed_on,
        value: row.values.get(entry.id) ?? null,
      }))
    : [];
  const plotted = points.filter((point) => point.value !== null);
  const heading = row
    ? `${row.method ? row.label : title}${row.unit ? ` (${row.unit})` : ""}`
    : title;

  if (plotted.length < 2)
    return (
      <Card>
        <h4 className="font-bold">{heading}</h4>
        <p className="mt-2 text-small text-nf-gris-texto">
          {plotted.length === 1 ? MIN_TEXT : "Sin datos para graficar."}
        </p>
      </Card>
    );

  const data = plotted.map((point) => ({
    ...point,
    label: formatDate(point.date),
  }));
  const summary = `Gráfico de líneas: ${heading}. ${plotted.length} evaluaciones entre el ${formatDate(plotted[0].date)} y el ${formatDate(plotted.at(-1)?.date)}. Los mismos datos están disponibles con el botón «Ver como tabla».`;

  return (
    <Card>
      <figure className="space-y-3">
        <figcaption>
          <h4 className="font-bold">{heading}</h4>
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
                width={52}
                domain={["auto", "auto"]}
                tick={tick}
                tickFormatter={(value: number) =>
                  formatClinical(Number(value.toFixed(2)), "numero")
                }
              />
              <Tooltip
                formatter={(value) => [
                  formatClinical(Number(value), magnitude),
                  title,
                ]}
              />
              <Line
                dataKey="value"
                name={title}
                type="linear"
                stroke="var(--color-nf-verde-oscuro)"
                strokeWidth={2}
                isAnimationActive={false}
                dot={{ r: 4, fill: "var(--color-nf-verde-oscuro)" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <Button
          variant="secondary"
          aria-expanded={asTable}
          aria-controls={tableId}
          onClick={() => setAsTable((open) => !open)}
        >
          {asTable ? "Ocultar tabla" : "Ver como tabla"}
        </Button>
        <div id={tableId}>
          {asTable && (
            <DataTable
              caption={`${heading}: valores por evaluación`}
              rows={plotted}
              rowKey={(point) => point.key}
              columns={[
                {
                  id: "fecha",
                  title: "Fecha",
                  value: (p) => formatDate(p.date),
                },
                {
                  id: "valor",
                  title: heading,
                  numeric: true,
                  value: (p) => formatClinical(p.value, magnitude),
                },
              ]}
            />
          )}
        </div>
      </figure>
    </Card>
  );
}

function SkinfoldBars({
  ordered,
  rows,
}: {
  ordered: Assessments;
  rows: ComparisonRow[];
}) {
  const [asTable, setAsTable] = useState(false);
  const tableId = useId();
  const folds = sites.filter((entry) => entry.group === "pliegue");
  // Hasta 4 evaluaciones: las más recientes.
  const shown = ordered.slice(-4);
  const data = folds.map((fold) => {
    const point: Record<string, string | number | null> = {
      site: fold.label,
    };
    const row = rows.find((entry) => entry.id === fold.site);
    for (const entry of shown)
      point[entry.id] = row?.values.get(entry.id) ?? null;
    return point;
  });
  const heading = "Pliegues cutáneos por evaluación (mm)";

  if (shown.length < 2)
    return (
      <Card>
        <h4 className="font-bold">{heading}</h4>
        <p className="mt-2 text-small text-nf-gris-texto">{MIN_TEXT}</p>
      </Card>
    );

  return (
    <Card>
      <figure className="space-y-3">
        <figcaption>
          <h4 className="font-bold">{heading}</h4>
          {ordered.length > 4 && (
            <p className="text-small text-nf-gris-texto">
              Se muestran las 4 evaluaciones más recientes.
            </p>
          )}
        </figcaption>
        <div
          role="img"
          aria-label={`Gráfico de barras agrupadas: 8 pliegues en ${shown.length} evaluaciones. Los mismos datos están disponibles con el botón «Ver como tabla».`}
          className="h-80 w-full"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              accessibilityLayer={false}
              margin={{ top: 12, right: 20, bottom: 8, left: 8 }}
            >
              <CartesianGrid stroke="var(--color-nf-linea)" vertical={false} />
              <XAxis dataKey="site" tick={tick} interval={0} />
              <YAxis width={44} tick={tick} />
              <Tooltip
                formatter={(value) =>
                  formatClinical(Number(value), "pliegue", { unit: "mm" })
                }
              />
              <Legend />
              {shown.map((entry, index) => (
                <Bar
                  key={entry.id}
                  dataKey={entry.id}
                  name={formatDate(entry.assessed_on)}
                  fill={barColors[index % barColors.length]}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <Button
          variant="secondary"
          aria-expanded={asTable}
          aria-controls={tableId}
          onClick={() => setAsTable((open) => !open)}
        >
          {asTable ? "Ocultar tabla" : "Ver como tabla"}
        </Button>
        <div id={tableId}>
          {asTable && (
            <DataTable
              caption={heading}
              rows={data}
              rowKey={(point) => String(point.site)}
              comparison
              columns={[
                { id: "sitio", title: "Pliegue", value: (p) => String(p.site) },
                ...shown.map((entry) => ({
                  id: entry.id,
                  title: formatDate(entry.assessed_on),
                  numeric: true,
                  value: (p: Record<string, string | number | null>) =>
                    formatClinical(p[entry.id] as number | null, "pliegue"),
                })),
              ]}
            />
          )}
        </div>
      </figure>
    </Card>
  );
}
