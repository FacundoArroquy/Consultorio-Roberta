import {
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  Select,
  filterByDateRange,
  formatClinical,
  formatDate,
  goalDistance,
  summarizeEvolution,
} from "@nutrifree/ui";
import type { EvolutionReference, EvolutionSummary } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { ArrowDown, ArrowUp, ChartLine } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import { ReportPanel } from "../reports/report-panel";
import { buildTableReport } from "../reports/report-model";
import { EvolutionChart } from "./evolution-charts";
import { useEvolutionRows } from "./evolution-data";
import { evolutionIndicators, readingsOf } from "./evolution-indicators";
import type { EvolutionIndicator, EvolutionRow } from "./evolution-indicators";
import { Goals, useGoalsData } from "./goals";

type Goal = Tables<"clinical_goals">;
type Mode = "inicial" | "anterior" | "elegida";

const modes: Record<Mode, string> = {
  inicial: "La primera medición",
  anterior: "La medición anterior",
  elegida: "Una consulta que elijo",
};

const unitOf = (indicator: EvolutionIndicator) =>
  indicator.unit === "nivel" ? {} : { unit: indicator.unit };

const looksLikeZero = (text: string) => /^[−-]?0(?:,0+)?(?:\s|$)/.test(text);

function signed(text: string, value: number) {
  return value > 0 && !looksLikeZero(text) ? `+${text}` : text;
}

function Change({
  indicator,
  summary,
}: {
  indicator: EvolutionIndicator;
  summary: EvolutionSummary;
}) {
  if (summary.delta === null) return <span aria-label="sin dato">—</span>;
  const amount =
    summary.deltaKind === "pp"
      ? formatClinical(summary.delta, "puntosPorcentuales")
      : formatClinical(summary.delta, indicator.magnitude, unitOf(indicator));
  const percent =
    summary.deltaPct === null
      ? null
      : formatClinical(summary.deltaPct, "variacionPorcentual");
  if (looksLikeZero(amount)) return <span>Sin cambios</span>;
  const increase = summary.delta > 0;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {increase ? (
        <ArrowUp size={16} aria-hidden="true" />
      ) : (
        <ArrowDown size={16} aria-hidden="true" />
      )}
      <span>
        {increase ? "Subió " : "Bajó "}
        {signed(amount, summary.delta)}
        {percent !== null && summary.deltaPct !== null
          ? ` · ${signed(percent, summary.deltaPct)}`
          : ""}
      </span>
    </span>
  );
}

function IndicatorCard({
  indicator,
  summary,
  mode,
  goals,
  provisional,
}: {
  indicator: EvolutionIndicator;
  summary: EvolutionSummary;
  mode: Mode;
  goals: readonly Goal[];
  provisional: boolean;
}) {
  const { initial, latest, reference } = summary;
  if (!latest || !initial) return null;
  const fmt = (value: number | null) =>
    formatClinical(value, indicator.magnitude, unitOf(indicator));
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-h3 font-bold">{indicator.label}</h3>
        {indicator.source === "omron" && (
          <span className="rounded-control bg-nf-sistema px-2 py-1 text-small">
            Estimación Omron
          </span>
        )}
      </div>
      <p>
        <span className="text-h1 font-bold tabular-nums">
          {fmt(latest.value)}
        </span>
        <span className="block text-small text-nf-gris-texto">
          Último valor válido, al {formatDate(latest.date)}
        </span>
        {provisional && (
          <span className="block text-small text-nf-gris-texto">
            Incluye valores de una consulta en borrador.
          </span>
        )}
      </p>
      <dl className="space-y-2 rounded-control bg-nf-sistema p-3">
        <div>
          <dt className="text-small">Inicial</dt>
          <dd className="tabular-nums">
            {fmt(initial.value)} · {formatDate(initial.date)}
          </dd>
        </div>
        {mode !== "inicial" && (
          <div>
            <dt className="text-small">Consulta de referencia</dt>
            <dd className="tabular-nums">
              {reference ? (
                `${fmt(reference.value)} · ${formatDate(reference.date)}`
              ) : (
                <>
                  <span aria-label="sin dato">—</span>
                  <span className="block text-small text-nf-gris-texto">
                    No hay un valor para comparar.
                  </span>
                </>
              )}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-small">Cambio</dt>
          <dd className="tabular-nums">
            <Change indicator={indicator} summary={summary} />
          </dd>
        </div>
        <div>
          <dt className="text-small">Días entre controles</dt>
          <dd className="tabular-nums">
            {summary.days === null ? (
              <span aria-label="sin dato">—</span>
            ) : (
              `${summary.days} ${summary.days === 1 ? "día" : "días"}`
            )}
          </dd>
        </div>
        {goals.map((goal) => {
          const target = goal.target_value;
          const distance = goalDistance(latest, indicator.unit, {
            target,
            unit: goal.unit ?? "",
          });
          return (
            <div key={goal.id}>
              <dt className="text-small">
                {target !== null
                  ? `Distancia al objetivo (${fmt(target)})`
                  : `Objetivo con rango (${fmt(goal.target_min)} a ${fmt(goal.target_max)})`}
              </dt>
              <dd className="tabular-nums">
                {distance === null ? (
                  <>
                    <span aria-label="sin dato">—</span>
                    {target === null && (
                      <span className="block text-small text-nf-gris-texto">
                        La distancia a un rango todavía no se calcula.
                      </span>
                    )}
                  </>
                ) : (
                  signed(fmt(distance), distance)
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </Card>
  );
}

type Column = {
  id: string;
  title: string;
  numeric?: boolean;
  value: (row: EvolutionRow) => ReactNode;
};

function number(
  title: string,
  id: string,
  pick: (row: EvolutionRow) => number | null,
  magnitude: EvolutionIndicator["magnitude"],
): Column {
  return {
    id,
    title,
    numeric: true,
    value: (row) => {
      const value = pick(row);
      return value === null ? null : formatClinical(value, magnitude);
    },
  };
}

function tableColumns(
  rows: readonly EvolutionRow[],
  patientId: string,
): Column[] {
  const has = (pick: (row: EvolutionRow) => unknown) =>
    rows.some((row) => pick(row) !== null);
  const optional: [boolean, Column][] = [
    [
      has((row) => row.weight_kg),
      number("Peso (kg)", "peso", (row) => row.weight_kg, "peso"),
    ],
    [
      has((row) => row.height_cm),
      number("Talla (cm)", "talla", (row) => row.height_cm, "talla"),
    ],
    [
      has((row) => row.bmi),
      number("IMC (kg/m²)", "imc", (row) => row.bmi, "imc"),
    ],
    [
      has((row) => row.waist_cm),
      number("Cintura (cm)", "cintura", (row) => row.waist_cm, "perimetro"),
    ],
    [
      has((row) => row.hip_cm),
      number("Cadera (cm)", "cadera", (row) => row.hip_cm, "perimetro"),
    ],
    [
      has((row) => row.waist_hip_ratio),
      number("ICC", "icc", (row) => row.waist_hip_ratio, "icc"),
    ],
    [
      has((row) => row.body_fat_pct),
      number(
        "Grasa Omron (%)",
        "grasa",
        (row) => row.body_fat_pct,
        "porcentaje",
      ),
    ],
    [
      has((row) => row.skeletal_muscle_pct),
      number(
        "Músculo Omron (%)",
        "musculo",
        (row) => row.skeletal_muscle_pct,
        "porcentaje",
      ),
    ],
    [
      has((row) => row.visceral_fat_level),
      number(
        "Nivel visceral Omron",
        "visceral",
        (row) => row.visceral_fat_level,
        "numero",
      ),
    ],
    [
      has((row) => row.fat_mass_kg),
      number(
        "Masa grasa Omron (kg)",
        "masa-grasa",
        (row) => row.fat_mass_kg,
        "composicionKg",
      ),
    ],
    [
      has((row) => row.fat_free_mass_kg),
      number(
        "Masa libre de grasa Omron (kg)",
        "masa-libre",
        (row) => row.fat_free_mass_kg,
        "composicionKg",
      ),
    ],
    [
      has((row) => row.omron_device_model),
      {
        id: "equipo",
        title: "Equipo Omron",
        value: (row) => row.omron_device_model,
      },
    ],
    [
      has((row) => row.observations),
      {
        id: "observaciones",
        title: "Observaciones",
        value: (row) =>
          row.observations && (
            <span className="line-clamp-2 max-w-xs">{row.observations}</span>
          ),
      },
    ],
  ];
  return [
    {
      id: "consulta",
      title: "Consulta",
      value: (row) => (
        <Link
          to={`/pacientes/${patientId}/consultas/${row.consultation_id}`}
          aria-label={`Abrir la consulta del ${formatDate(row.consultation_on)}`}
        >
          {formatDate(row.consultation_on)}
        </Link>
      ),
    },
    {
      id: "estado",
      title: "Estado",
      value: (row) => (row.status === "finalizada" ? "Finalizada" : "Borrador"),
    },
    ...optional.filter(([visible]) => visible).map(([, column]) => column),
  ];
}

const chartGroups = [
  ["Peso", ["peso"]],
  ["IMC", ["imc"]],
  ["Cintura", ["cintura"]],
  ["Grasa corporal", ["grasa_omron_pct"]],
  ["Músculo esquelético", ["musculo_omron_pct"]],
  ["Nivel de grasa visceral", ["visceral_omron"]],
  [
    "Masa grasa y masa libre de grasa",
    ["masa_grasa_omron", "masa_libre_omron"],
  ],
] as const;

function EvolutionData({
  client,
  organizationId,
  patientId,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [mode, setMode] = useState<Mode>("inicial");
  const [chosen, setChosen] = useState("");
  const query = useEvolutionRows(client, organizationId, patientId);
  const goalsQuery = useGoalsData(client, organizationId, patientId);

  if (query.isPending) return <p role="status">Cargando evolución…</p>;
  if (!query.data)
    return (
      <div className="space-y-3">
        <p role="alert">No pudimos cargar la evolución.</p>
        <Button onClick={() => void query.refetch()}>Reintentar</Button>
      </div>
    );

  const all = query.data;
  if (!all.length)
    return (
      <Card>
        <EmptyState
          title="Todavía no hay datos para mostrar"
          icon={<ChartLine size={24} />}
          action={
            <Link
              to={`/pacientes/${patientId}/consultas`}
              className="nf-button nf-button-primary no-underline"
            >
              Nueva consulta
            </Link>
          }
        >
          Cuando cargues la primera consulta, la vas a ver acá.
        </EmptyState>
      </Card>
    );

  const invalidRange = Boolean(from && to && from > to);
  const rows = invalidRange
    ? []
    : filterByDateRange(
        all.map((row) => ({ ...row, date: row.consultation_on })),
        from || null,
        to || null,
      );
  const chosenKey = rows.some((row) => row.consultation_id === chosen)
    ? chosen
    : ((rows.at(-2) ?? rows.at(-1))?.consultation_id ?? "");
  const reference: EvolutionReference =
    mode === "elegida" ? { mode, key: chosenKey } : { mode };
  const goals: Goal[] = (goalsQuery.data?.goals ?? []).filter(
    (goal) => goal.status === "activo" && goal.goal_kind === "cuantitativo",
  );
  const cards = evolutionIndicators.flatMap((indicator) => {
    const summary = summarizeEvolution(
      indicator,
      readingsOf(indicator, rows),
      reference,
    );
    return summary.latest ? [{ indicator, summary }] : [];
  });
  const filtered = Boolean(from || to);

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <h2 className="text-h2 font-bold">Filtros</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Desde"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => setFrom(event.target.value)}
          />
          <Input
            label="Hasta"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
            error={
              invalidRange
                ? "La fecha «Hasta» no puede ser anterior a «Desde»."
                : undefined
            }
          />
          <Select
            label="Comparar con"
            value={mode}
            onChange={(event) => setMode(event.target.value as Mode)}
          >
            {Object.entries(modes).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
          {mode === "elegida" && (
            <Select
              label="Consulta de referencia"
              value={chosenKey}
              onChange={(event) => setChosen(event.target.value)}
            >
              {[...rows].reverse().map((row) => (
                <option key={row.consultation_id} value={row.consultation_id}>
                  {formatDate(row.consultation_on)}
                </option>
              ))}
            </Select>
          )}
        </div>
        {filtered && (
          <Button
            variant="secondary"
            onClick={() => {
              setFrom("");
              setTo("");
            }}
          >
            Quitar fechas
          </Button>
        )}
      </Card>

      {!rows.length ? (
        <Card>
          <p>
            {invalidRange
              ? "Corregí las fechas para ver la evolución."
              : "No hay consultas en esas fechas. Probá con otro rango."}
          </p>
        </Card>
      ) : (
        <>
          {rows.length === 1 && (
            <p className="rounded-control bg-nf-sistema p-3">
              Con el próximo control vas a ver las diferencias.
            </p>
          )}
          <section className="space-y-3" aria-labelledby="evolucion-resumen">
            <h2 id="evolucion-resumen" className="text-h2 font-bold">
              Resumen por indicador
            </h2>
            {cards.length ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cards.map(({ indicator, summary }) => (
                  <IndicatorCard
                    key={indicator.id}
                    indicator={indicator}
                    summary={summary}
                    mode={mode}
                    provisional={rows.some(
                      (row) =>
                        row.status === "borrador" &&
                        row.consultation_id === summary.latest?.key,
                    )}
                    goals={goals.filter(
                      (goal) =>
                        indicator.hasGoal &&
                        goal.indicator === indicator.id &&
                        goal.unit === indicator.unit,
                    )}
                  />
                ))}
              </div>
            ) : (
              <p>Las consultas de estas fechas todavía no tienen mediciones.</p>
            )}
          </section>

          <section className="space-y-3" aria-labelledby="evolucion-tabla">
            <h2 id="evolucion-tabla" className="text-h2 font-bold">
              Consultas
            </h2>
            <DataTable
              caption="Evolución por consulta"
              comparison
              rows={[...rows].reverse()}
              rowKey={(row) => row.consultation_id}
              columns={tableColumns(rows, patientId)}
            />
          </section>

          <ReportPanel
            client={client}
            organizationId={organizationId}
            patientId={patientId}
            reportType="evolucion"
            heading="Informe de evolución (PDF)"
            empty="Todavía no hay indicadores para incluir."
            items={cards.map(({ indicator }) => ({
              id: indicator.id,
              label: indicator.label,
            }))}
            build={({ selected, header, patientName, generatedOn }) =>
              buildTableReport({
                type: "evolucion",
                title: "Evolución",
                header,
                patientName,
                generatedOn,
                columns: rows.map((row) => formatDate(row.consultation_on)),
                rows: evolutionIndicators
                  .filter((indicator) => selected.includes(indicator.id))
                  .map((indicator) => ({
                    id: indicator.id,
                    label: `${indicator.label} (${indicator.unit})`,
                    cells: rows.map((row) => {
                      const value = indicator.value(row);
                      return value === null
                        ? "—"
                        : formatClinical(value, indicator.magnitude);
                    }),
                  })),
                notes: [
                  "Los valores provienen de las consultas del período seleccionado.",
                ],
              })
            }
          />

          {cards.length > 0 && (
            <section className="space-y-4" aria-labelledby="evolucion-graficos">
              <h2 id="evolucion-graficos" className="text-h2 font-bold">
                Gráficos
              </h2>
              <div className="grid gap-6 lg:grid-cols-2">
                {chartGroups.map(([title, ids]) => (
                  <EvolutionChart
                    key={title}
                    title={title}
                    indicators={ids.flatMap((id) =>
                      evolutionIndicators.filter(
                        (indicator) => indicator.id === id,
                      ),
                    )}
                    rows={rows}
                    goals={goals}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function Evolution({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  return (
    <div className="space-y-8">
      <EvolutionData
        client={client}
        organizationId={organizationId}
        patientId={patientId}
      />
      <section className="space-y-3" aria-labelledby="evolucion-objetivos">
        <h2 id="evolucion-objetivos" className="text-h2 font-bold">
          Objetivos
        </h2>
        <Goals client={client} organizationId={organizationId} />
      </section>
    </div>
  );
}
