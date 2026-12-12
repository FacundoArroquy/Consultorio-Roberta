import {
  Button,
  Card,
  DataTable,
  formatClinical,
  formatDate,
  validReadings,
} from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { useId, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import type { TooltipContentProps } from "recharts";
import { readingDate, readingsOf } from "./evolution-indicators";
import type { EvolutionIndicator, EvolutionRow } from "./evolution-indicators";

type Goal = Tables<"clinical_goals">;
type Point = Record<string, string | number | null> & {
  key: string;
  date: string;
  time: number;
};

const styles = [
  {
    color: "var(--color-nf-verde-oscuro)",
    symbol: "circle" as const,
  },
  {
    color: "var(--color-nf-verde-700)",
    symbol: "square" as const,
  },
];
const goalColor = "var(--color-nf-terracota)";

const unitOf = (indicator: EvolutionIndicator) =>
  indicator.unit === "nivel" ? undefined : indicator.unit;

function show(indicator: EvolutionIndicator, value: number | null) {
  return value === null
    ? null
    : formatClinical(value, indicator.magnitude, { unit: unitOf(indicator) });
}

export function EvolutionChart({
  title,
  indicators,
  rows,
  goals,
}: {
  title: string;
  indicators: readonly EvolutionIndicator[];
  rows: readonly EvolutionRow[];
  goals: readonly Goal[];
}) {
  const [asTable, setAsTable] = useState(false);
  const tableId = useId();
  const omron = indicators[0].source === "omron";
  const series = indicators.map((indicator, index) => {
    const readings = readingsOf(indicator, rows);
    const valid = validReadings(readings);
    return {
      indicator,
      style: styles[index % styles.length],
      values: new Map(valid.map((reading) => [reading.key, reading])),
      model: valid.at(-1)?.method,
      excluded:
        readings.filter(({ value }) => value !== null).length - valid.length,
      goals: goals.filter(
        (goal) =>
          goal.status === "activo" &&
          goal.goal_kind === "cuantitativo" &&
          goal.indicator === indicator.id &&
          goal.unit === indicator.unit,
      ),
    };
  });

  const data: Point[] = rows.map((row) => {
    const date = readingDate(indicators[0], row);
    const point: Point = {
      key: row.consultation_id,
      date,
      time: Date.parse(`${date}T12:00:00Z`),
    };
    for (const { indicator, values } of series)
      point[indicator.id] = values.get(row.consultation_id)?.value ?? null;
    return point;
  });
  const plotted = data.filter((point) =>
    series.some(({ indicator }) => point[indicator.id] !== null),
  );
  if (!plotted.length) return null;

  const first = plotted[0];
  const last = plotted[plotted.length - 1];
  const day = 86_400_000;
  const domain: [number, number] =
    first.time === last.time
      ? [first.time - 7 * day, last.time + 7 * day]
      : [first.time, last.time];
  const values = plotted.flatMap((point) =>
    series.flatMap(({ indicator }) => {
      const value = point[indicator.id];
      return typeof value === "number" ? [value] : [];
    }),
  );
  const targets = series.flatMap((entry) =>
    entry.goals.flatMap((goal) =>
      [goal.target_value, goal.target_min, goal.target_max].filter(
        (value): value is number => value !== null,
      ),
    ),
  );
  const bounds = [...values, ...targets];
  const low = Math.min(...bounds);
  const high = Math.max(...bounds);
  const margin = Math.max((high - low) * 0.2, Math.abs(high) * 0.03, 1);
  const yDomain: [number, number] = [
    Math.floor(low - margin),
    Math.ceil(high + margin),
  ];
  const radius = plotted.length <= 8 ? 5 : plotted.length <= 16 ? 4 : 3;
  const provisional = plotted.some((point) =>
    rows.some(
      (row) => row.consultation_id === point.key && row.status === "borrador",
    ),
  );
  const model = series[0].model;
  const excluded = Math.max(...series.map((entry) => entry.excluded));
  const goalList = series.flatMap((entry) => entry.goals);
  const hasLine = goalList.some((goal) => goal.target_value !== null);
  const hasBand = goalList.some(
    (goal) =>
      goal.target_value === null &&
      goal.target_min !== null &&
      goal.target_max !== null,
  );
  const unit = indicators.length === 1 ? unitOf(indicators[0]) : "kg";
  const heading = unit ? `${title} (${unit})` : title;
  const summary = `Gráfico de líneas: ${heading}. ${plotted.length} ${
    plotted.length === 1 ? "fecha" : "fechas"
  } entre el ${formatDate(first.date)} y el ${formatDate(last.date)}. Los mismos datos están disponibles con el botón «Ver como tabla».`;

  return (
    <Card>
      <figure className="space-y-3">
        <figcaption className="space-y-1">
          <h3 className="text-h3 font-bold">{heading}</h3>
          <p className="text-small text-nf-gris-texto">
            {omron && `Estimación Omron${model ? ` · equipo ${model}` : ""}. `}
            {hasLine && "La línea punteada marca el objetivo. "}
            {hasBand && "La zona sombreada marca el rango objetivo."}
          </p>
          {provisional && (
            <p className="text-small text-nf-gris-texto">
              Incluye valores de una consulta en borrador.
            </p>
          )}
          {excluded > 0 && (
            <p className="text-small text-nf-gris-texto">
              Se muestran solo las mediciones del último equipo, para no mezclar
              equipos distintos.
            </p>
          )}
        </figcaption>
        <div role="img" aria-label={summary} className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              accessibilityLayer={false}
              margin={{ top: 16, right: 24, bottom: 8, left: 8 }}
            >
              <CartesianGrid stroke="var(--color-nf-linea)" vertical={false} />
              <XAxis
                dataKey="time"
                type="number"
                scale="time"
                domain={domain}
                ticks={plotted.map((point) => point.time)}
                tickFormatter={(time: number) => formatDate(new Date(time))}
                tick={{ fill: "var(--color-nf-gris-texto)", fontSize: 12 }}
                padding={{ left: 12, right: 12 }}
                minTickGap={24}
              />
              <YAxis
                domain={yDomain}
                width={52}
                tick={{ fill: "var(--color-nf-gris-texto)", fontSize: 12 }}
                tickFormatter={(value: number) =>
                  formatClinical(Number(value.toFixed(2)), "numero")
                }
              />
              <Tooltip
                content={(props) => <ChartTooltip {...props} series={series} />}
              />
              {series.length > 1 && <Legend />}
              {series.flatMap(({ indicator, goals: own }) =>
                own.flatMap((goal) => {
                  const text = show(indicator, goal.target_value);
                  const name =
                    series.length > 1
                      ? `Objetivo ${indicator.label.toLowerCase()}`
                      : "Objetivo";
                  if (goal.target_value !== null)
                    return (
                      <ReferenceLine
                        key={goal.id}
                        y={goal.target_value}
                        stroke={goalColor}
                        strokeWidth={2}
                        strokeDasharray="6 4"
                        ifOverflow="visible"
                        label={{
                          value: `${name} ${text}`,
                          position: "insideTopRight",
                          dy: -20,
                          stroke: "var(--color-nf-blanco)",
                          strokeWidth: 4,
                          paintOrder: "stroke",
                          fill: goalColor,
                          fontSize: 12,
                        }}
                      />
                    );
                  if (goal.target_min === null || goal.target_max === null)
                    return [];
                  return (
                    <ReferenceArea
                      key={goal.id}
                      y1={goal.target_min}
                      y2={goal.target_max}
                      fill="var(--color-nf-lima)"
                      fillOpacity={0.4}
                      stroke={goalColor}
                      strokeDasharray="6 4"
                      ifOverflow="visible"
                      label={{
                        value: `${name} ${show(indicator, goal.target_min)} a ${show(indicator, goal.target_max)}`,
                        position: "insideTopRight",
                        dy: -20,
                        stroke: "var(--color-nf-blanco)",
                        strokeWidth: 4,
                        paintOrder: "stroke",
                        fill: goalColor,
                        fontSize: 12,
                      }}
                    />
                  );
                }),
              )}
              {series.map(({ indicator, style }) => (
                <Line
                  key={indicator.id}
                  dataKey={indicator.id}
                  name={indicator.label}
                  type="linear"
                  stroke={style.color}
                  strokeWidth={2}
                  connectNulls={false}
                  isAnimationActive={false}
                  dot={{
                    symbol: style.symbol,
                    r: radius,
                    fill: style.color,
                    stroke: style.color,
                  }}
                  activeDot={{
                    symbol: style.symbol,
                    r: radius + 2,
                    fill: style.color,
                    stroke: style.color,
                  }}
                />
              ))}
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
              caption={`${heading}: valores por consulta`}
              rows={data}
              rowKey={(point) => point.key}
              comparison
              columns={[
                {
                  id: "fecha",
                  title: "Fecha",
                  value: (point) => formatDate(point.date),
                },
                ...series.map(({ indicator }) => ({
                  id: indicator.id,
                  title: unitOf(indicator)
                    ? `${indicator.label} (${unitOf(indicator)})`
                    : indicator.label,
                  numeric: true,
                  value: (point: Point) =>
                    formatClinical(
                      point[indicator.id] as number | null,
                      indicator.magnitude,
                    ),
                })),
              ]}
            />
          )}
        </div>
      </figure>
    </Card>
  );
}

function ChartTooltip({
  active,
  payload,
  series,
}: TooltipContentProps & {
  series: { indicator: EvolutionIndicator; model: string | undefined }[];
}) {
  const point = payload?.[0]?.payload as Point | undefined;
  if (!active || !point) return null;
  const present = series.filter(
    ({ indicator }) => point[indicator.id] !== null,
  );
  if (!present.length) return null;
  return (
    <div className="rounded-control border border-nf-linea bg-nf-blanco p-2 text-small text-nf-verde-oscuro shadow-lg">
      <p className="font-bold">{formatDate(point.date)}</p>
      {present.map(({ indicator, model }) => (
        <p key={indicator.id}>
          {indicator.label}: {show(indicator, point[indicator.id] as number)}
          {model ? ` · Omron ${model}` : ""}
        </p>
      ))}
    </div>
  );
}
