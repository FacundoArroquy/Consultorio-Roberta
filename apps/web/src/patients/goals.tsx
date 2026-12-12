import {
  Button,
  Card,
  Input,
  Select,
  formatClinical,
  formatDate,
  formatDateTime,
} from "@nutrifree/ui";
import { birthDateToIso } from "@nutrifree/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import { localNumeric, readNumeric } from "./clinical-number";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "./clinical-text-form";

const indicators = {
  peso: ["Peso", "kg"],
  cintura: ["Cintura", "cm"],
  imc: ["IMC", "kg/m²"],
  grasa_omron_pct: ["Grasa corporal Omron", "%"],
  musculo_omron_pct: ["Músculo esquelético Omron", "%"],
  masa_grasa_omron: ["Masa grasa estimada Omron", "kg"],
  masa_libre_omron: ["Masa libre de grasa estimada Omron", "kg"],
} as const;

const statuses = {
  activo: "Activo",
  cumplido: "Cumplido",
  no_cumplido: "No cumplido",
  reemplazado: "Reemplazado",
};

function predefined(indicator: string) {
  return Object.hasOwn(indicators, indicator)
    ? indicators[indicator as keyof typeof indicators]
    : undefined;
}

export const goalsKey = (organizationId: string, patientId: string) => [
  "clinical-goals",
  organizationId,
  patientId,
];

export function useGoalsData(
  client: AuthClient,
  organizationId: string,
  patientId: string,
) {
  const identity = { organization_id: organizationId, patient_id: patientId };
  return useQuery({
    queryKey: goalsKey(organizationId, patientId),
    queryFn: async ({ signal }) => {
      const [goals, progress, consultations] = await Promise.all([
        client
          .from("clinical_goals")
          .select("*")
          .match(identity)
          .is("archived_at", null)
          .order("defined_on", { ascending: false })
          .abortSignal(signal),
        client
          .from("v_goal_progress")
          .select("*")
          .match(identity)
          .abortSignal(signal),
        client
          .from("consultations")
          .select("id,consultation_at")
          .match(identity)
          .is("archived_at", null)
          .order("consultation_at", { ascending: false })
          .abortSignal(signal),
      ]);
      if (goals.error || progress.error || consultations.error)
        throw goals.error ?? progress.error ?? consultations.error;
      return {
        goals: goals.data,
        progress: progress.data,
        consultations: consultations.data ?? [],
      };
    },
  });
}

export function Goals({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const cache = useQueryClient();
  const queryKey = goalsKey(organizationId, patientId);
  const identity = { organization_id: organizationId, patient_id: patientId };
  const [editing, setEditing] = useState<string>();
  const [kind, setKind] = useState("cuantitativo");
  const [indicator, setIndicator] = useState("peso");
  const [range, setRange] = useState(false);
  const [archiveError, setArchiveError] = useState(false);
  const query = useGoalsData(client, organizationId, patientId);
  if (query.isPending) return <p role="status">Cargando objetivos…</p>;
  if (!query.data) return <p role="alert">No pudimos cargar los objetivos.</p>;
  const goal = query.data.goals.find(({ id }) => id === editing);
  const known = predefined(indicator);
  const quantitative = kind === "cuantitativo";

  return (
    <div className="space-y-4">
      <Button
        onClick={() => {
          setEditing("new");
          setKind("cuantitativo");
          setIndicator("peso");
          setRange(false);
        }}
      >
        Nuevo objetivo
      </Button>
      {archiveError && <p role="alert">No pudimos archivar el objetivo.</p>}
      {editing && (
        <ClinicalTextForm
          key={editing}
          label="Guardar objetivo"
          save={async (form) => {
            const name =
              quantitative && known
                ? indicator
                : optionalText(form, "indicator");
            const definedOn = birthDateToIso(
              optionalText(form, "defined_on") ?? "",
            );
            const targetRaw = optionalText(form, "target_on");
            const targetOn = targetRaw ? birthDateToIso(targetRaw) : null;
            const unit = quantitative
              ? (known?.[1] ?? optionalText(form, "unit"))
              : null;
            const target =
              quantitative && !range
                ? readNumeric(form, "target_value", "objetivo", {
                    allowZero: true,
                  })
                : null;
            const minimum =
              quantitative && range
                ? readNumeric(form, "target_min", "mínimo", { allowZero: true })
                : null;
            const maximum =
              quantitative && range
                ? readNumeric(form, "target_max", "máximo", { allowZero: true })
                : null;
            const text = quantitative
              ? null
              : optionalText(form, "qualitative_target");
            const dateError =
              targetRaw && (!targetOn || (definedOn && targetOn < definedOn));
            if (
              !name ||
              !definedOn ||
              dateError ||
              (!quantitative && !text) ||
              (quantitative &&
                (!unit ||
                  (range
                    ? minimum === null ||
                      maximum === null ||
                      Number(minimum) > Number(maximum)
                    : target === null)))
            )
              throw new FormValidationError(
                "Revisá el indicador, las fechas y el objetivo.",
              );
            const fields = {
              indicator: name,
              goal_kind: kind,
              unit,
              defined_on: definedOn,
              target_on: targetOn,
              consultation_id: optionalText(form, "consultation_id"),
              target_value: target === null ? null : Number(target),
              target_min: minimum === null ? null : Number(minimum),
              target_max: maximum === null ? null : Number(maximum),
              qualitative_target: text,
              priority: optionalText(form, "priority"),
              context: optionalText(form, "context"),
              observations: optionalText(form, "observations"),
              status: optionalText(form, "status") ?? "activo",
            };
            const result = goal
              ? await client
                  .from("clinical_goals")
                  .update(fields)
                  .match(identity)
                  .eq("id", goal.id)
                  .select("id")
                  .single()
              : await client
                  .from("clinical_goals")
                  .insert({ ...identity, ...fields });
            if (result.error) throw result.error;
            await cache.invalidateQueries({ queryKey });
            setEditing(undefined);
          }}
        >
          <Select
            label="Tipo de objetivo"
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="cuantitativo">Cuantitativo</option>
            <option value="cualitativo">Cualitativo</option>
          </Select>
          {quantitative && (
            <Select
              label="Indicador cuantitativo"
              value={indicator}
              onChange={(event) => setIndicator(event.target.value)}
            >
              {Object.entries(indicators).map(([key, [label]]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
              <option value="otro">Otro indicador</option>
            </Select>
          )}
          {(!quantitative || !known) && (
            <Input
              label="Indicador"
              name="indicator"
              defaultValue={goal?.indicator}
              required
            />
          )}
          {quantitative ? (
            <>
              {known ? (
                <p>Unidad: {known[1]}</p>
              ) : (
                <Input
                  label="Unidad"
                  name="unit"
                  defaultValue={goal?.unit ?? ""}
                  required
                />
              )}
              <Select
                label="Forma del objetivo"
                value={range ? "rango" : "valor"}
                onChange={(event) => setRange(event.target.value === "rango")}
              >
                <option value="valor">Valor puntual</option>
                <option value="rango">Rango</option>
              </Select>
              {range ? (
                <>
                  <Input
                    label="Mínimo"
                    name="target_min"
                    defaultValue={localNumeric(goal?.target_min)}
                    inputMode="decimal"
                    required
                  />
                  <Input
                    label="Máximo"
                    name="target_max"
                    defaultValue={localNumeric(goal?.target_max)}
                    inputMode="decimal"
                    required
                  />
                </>
              ) : (
                <Input
                  label="Valor objetivo"
                  name="target_value"
                  defaultValue={localNumeric(goal?.target_value)}
                  inputMode="decimal"
                  required
                />
              )}
            </>
          ) : (
            <ClinicalText
              name="qualitative_target"
              label="Objetivo cualitativo"
              value={goal?.qualitative_target}
            />
          )}
          <Input
            label="Fecha de definición"
            name="defined_on"
            hint="DD/MM/AAAA"
            defaultValue={formatDate(goal?.defined_on ?? new Date())}
            required
          />
          <Input
            label="Fecha objetivo"
            name="target_on"
            hint="DD/MM/AAAA"
            defaultValue={goal?.target_on ? formatDate(goal.target_on) : ""}
          />
          <Select
            label="Consulta asociada"
            name="consultation_id"
            defaultValue={goal?.consultation_id ?? ""}
          >
            <option value="">Sin consulta asociada</option>
            {query.data.consultations.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {formatDateTime(entry.consultation_at)}
              </option>
            ))}
          </Select>
          <Input
            label="Prioridad"
            name="priority"
            defaultValue={goal?.priority ?? ""}
          />
          <Select
            label="Estado"
            name="status"
            defaultValue={goal?.status ?? "activo"}
          >
            {Object.entries(statuses).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
          <ClinicalText name="context" label="Contexto" value={goal?.context} />
          <ClinicalText
            name="observations"
            label="Observaciones"
            value={goal?.observations}
          />
        </ClinicalTextForm>
      )}
      {!query.data.goals.length && <p>No hay objetivos definidos.</p>}
      {query.data.goals.map((item) => {
        const progress = query.data.progress.find(({ id }) => id === item.id);
        const unit = item.unit ?? undefined;
        const fmt = (value: number | null | undefined) =>
          formatClinical(value, "numero", { unit });
        return (
          <Card key={item.id} className="space-y-3">
            <h2 className="text-h2 font-bold">
              {predefined(item.indicator)?.[0] ?? item.indicator}
            </h2>
            <p>
              {statuses[item.status as keyof typeof statuses]} ·{" "}
              {formatDate(item.defined_on)}
            </p>
            <p>
              {item.qualitative_target ??
                (item.target_value === null
                  ? `${fmt(item.target_min)} a ${fmt(item.target_max)}`
                  : fmt(item.target_value))}
            </p>
            {item.goal_kind === "cuantitativo" && (
              <dl>
                <div>
                  <dt>Inicial</dt>
                  <dd>{fmt(progress?.initial_value)}</dd>
                </div>
                <div>
                  <dt>Último compatible</dt>
                  <dd>
                    {fmt(progress?.latest_value)}{" "}
                    {progress?.latest_on && formatDate(progress.latest_on)}
                  </dd>
                </div>
                {item.target_value !== null && (
                  <div>
                    <dt>Distancia al objetivo</dt>
                    <dd>{fmt(progress?.distance)}</dd>
                  </div>
                )}
              </dl>
            )}
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setEditing(item.id);
                  setKind(item.goal_kind);
                  setIndicator(
                    predefined(item.indicator) ? item.indicator : "otro",
                  );
                  setRange(item.target_min !== null);
                }}
              >
                Editar objetivo
              </Button>
              <Button
                variant="secondary"
                onClick={async () => {
                  setArchiveError(false);
                  const { error } = await client
                    .from("clinical_goals")
                    .update({ archived_at: new Date().toISOString() })
                    .match(identity)
                    .eq("id", item.id)
                    .select("id")
                    .single();
                  if (error) {
                    setArchiveError(true);
                    return;
                  }
                  if (editing === item.id) setEditing(undefined);
                  await cache.invalidateQueries({ queryKey });
                }}
              >
                Archivar objetivo
              </Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
