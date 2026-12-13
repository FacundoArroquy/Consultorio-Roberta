import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  formatClinical,
  formatDate,
  missingSkinfolds,
  toLocalDate,
} from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { birthDateToIso } from "@nutrifree/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";
import { localNumeric, readNumeric } from "../patients/clinical-number";
import { AnthropometryCharts } from "./charts";
import { Comparison } from "./comparison";
import { Composition } from "./composition";
import { Report } from "./report";
import { activityLevels, siteGroups, sites } from "./sites";

const NEW = "nueva";

export function Anthropometry({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const cache = useQueryClient();
  const [selected, setSelected] = useState<string>(NEW);
  const queryKey = ["anthropometry", organizationId, patientId];
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const [assessments, measurements, results] = await Promise.all([
        client
          .from("anthropometry_assessments")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("patient_id", patientId)
          .is("archived_at", null)
          .order("assessed_on", { ascending: false })
          .abortSignal(signal),
        client
          .from("anthropometry_measurements")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("patient_id", patientId)
          .is("archived_at", null)
          .abortSignal(signal),
        client
          .from("anthropometry_results")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("patient_id", patientId)
          .is("archived_at", null)
          .abortSignal(signal),
      ]);
      if (assessments.error || measurements.error || results.error)
        throw assessments.error ?? measurements.error ?? results.error;
      return {
        assessments: assessments.data,
        measurements: measurements.data,
        results: results.data,
      };
    },
  });

  if (query.isPending) return <p role="status">Cargando antropometría…</p>;
  if (!query.data)
    return (
      <Card>
        <EmptyState title="No pudimos cargar la antropometría" />
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Reintentar
        </Button>
      </Card>
    );

  const { assessments, measurements, results } = query.data;
  const current = assessments.find((entry) => entry.id === selected);
  const currentMeasurements = new Map(
    measurements
      .filter((entry) => entry.assessment_id === current?.id)
      .map((entry) => [entry.site, entry]),
  );
  const readOnly = current?.status === "finalizada";

  return (
    <div className="space-y-4">
      <Comparison
        assessments={assessments}
        measurements={measurements}
        results={results}
        selectedId={current?.id ?? NEW}
        onEdit={setSelected}
      />

      <AnthropometryCharts
        assessments={assessments}
        measurements={measurements}
        results={results}
      />

      <Card>
        <h3 className="text-h3 font-bold">Evaluaciones antropométricas</h3>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Select
            label="Evaluación"
            value={current ? current.id : NEW}
            onChange={(event) => setSelected(event.target.value)}
          >
            <option value={NEW}>Nueva evaluación</option>
            {assessments.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {formatDate(entry.assessed_on)} · evaluación{" "}
                {entry.evaluation_number ?? "—"} ·{" "}
                {entry.status === "finalizada" ? "finalizada" : "borrador"}
              </option>
            ))}
          </Select>
          {current && !readOnly && (
            <FinalizeButton
              client={client}
              assessmentId={current.id}
              onDone={async () => {
                await cache.invalidateQueries({ queryKey });
              }}
            />
          )}
        </div>
        {readOnly && (
          <p className="mt-3 text-small text-nf-gris-texto">
            Evaluación finalizada: queda en solo lectura.
          </p>
        )}
      </Card>

      {current && (
        <Derived assessment={current} measurements={currentMeasurements} />
      )}

      <ClinicalTextForm
        key={current?.id ?? NEW}
        label={readOnly ? "Evaluación finalizada" : "Guardar borrador"}
        save={async (form) => {
          if (readOnly)
            throw new FormValidationError(
              "La evaluación está finalizada y no se puede editar.",
            );
          const assessedOn = birthDateToIso(
            optionalText(form, "assessed_on") ?? "",
          );
          if (!assessedOn)
            throw new FormValidationError(
              "Ingresá una fecha válida en formato DD/MM/AAAA.",
            );
          const rows = readMeasurements(form);
          const evaluationNumber = readNumeric(
            form,
            "evaluation_number",
            "número de evaluación",
            { integer: true },
          );
          const fields = {
            assessed_on: assessedOn,
            evaluation_number:
              evaluationNumber === null ? null : Number(evaluationNumber),
            subject_number: optionalText(form, "subject_number"),
            measurer_name: optionalText(form, "measurer_name"),
            recorder_name: optionalText(form, "recorder_name"),
            sport: optionalText(form, "sport"),
            position: optionalText(form, "position"),
            activity_level: optionalText(form, "activity_level"),
            menstruation: optionalText(form, "menstruation"),
            equipment: optionalText(form, "equipment"),
            calibration: optionalText(form, "calibration"),
            technical_quality: optionalText(form, "technical_quality"),
            observations: optionalText(form, "observations"),
          };
          const identity = {
            organization_id: organizationId,
            patient_id: patientId,
          };
          const assessmentId = current?.id ?? crypto.randomUUID();
          const saved = current
            ? await client
                .from("anthropometry_assessments")
                .update(fields)
                .match(identity)
                .eq("id", assessmentId)
                .select("id")
                .single()
            : await client
                .from("anthropometry_assessments")
                .insert({ id: assessmentId, ...identity, ...fields });
          if (saved.error) throw saved.error;

          for (const row of rows) {
            const stored = currentMeasurements.get(row.site);
            if (!stored && row.empty) continue;
            const values = {
              value_1: row.values[0],
              value_2: row.values[1],
              value_3: row.values[2],
              final_value: row.final,
              selection_procedure: row.final === null ? null : "manual",
            } as const;
            const result = stored
              ? await client
                  .from("anthropometry_measurements")
                  .update(values)
                  .eq("id", stored.id)
              : await client.from("anthropometry_measurements").insert({
                  ...identity,
                  assessment_id: assessmentId,
                  site: row.site,
                  ...values,
                });
            if (result.error) throw result.error;
          }
          await cache.invalidateQueries({ queryKey });
          setSelected(assessmentId);
        }}
      >
        <fieldset disabled={readOnly} className="space-y-4">
          <h3 className="text-h3 font-bold">
            Proforma ISAK · {current ? "editar evaluación" : "nueva evaluación"}
          </h3>
          <div className="grid gap-3 md:grid-cols-3">
            <Input
              label="Fecha"
              name="assessed_on"
              hint="DD/MM/AAAA"
              defaultValue={formatDate(
                current?.assessed_on ?? toLocalDate(new Date()),
              )}
              required
            />
            <Input
              label="Nº de evaluación"
              name="evaluation_number"
              inputMode="numeric"
              defaultValue={localNumeric(
                current?.evaluation_number ?? assessments.length + 1,
              )}
            />
            <Input
              label="Sujeto nº"
              name="subject_number"
              defaultValue={current?.subject_number ?? ""}
            />
            <Input
              label="Medidor/a"
              name="measurer_name"
              defaultValue={current?.measurer_name ?? ""}
            />
            <Input
              label="Anotador/a"
              name="recorder_name"
              defaultValue={current?.recorder_name ?? ""}
            />
            <Input
              label="Deporte"
              name="sport"
              defaultValue={current?.sport ?? ""}
            />
            <Input
              label="Posición"
              name="position"
              defaultValue={current?.position ?? ""}
            />
            <Select
              label="Nivel de actividad"
              name="activity_level"
              defaultValue={current?.activity_level ?? ""}
            >
              <option value="">Sin indicar</option>
              {activityLevels.map((level) => (
                <option key={level}>{level}</option>
              ))}
            </Select>
            <Input
              label="Menstruación (si corresponde)"
              name="menstruation"
              defaultValue={current?.menstruation ?? ""}
            />
            <Input
              label="Equipamiento"
              name="equipment"
              defaultValue={current?.equipment ?? ""}
            />
            <Input
              label="Calibración"
              name="calibration"
              defaultValue={current?.calibration ?? ""}
            />
            <Input
              label="Calidad técnica"
              name="technical_quality"
              defaultValue={current?.technical_quality ?? ""}
            />
          </div>

          {siteGroups.map(({ group, title }) => (
            <section key={group} className="space-y-2">
              <h4 className="font-bold">{title}</h4>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[34rem] text-left">
                  <thead>
                    <tr>
                      <th scope="col">Sitio</th>
                      <th scope="col">Medición 1</th>
                      <th scope="col">Medición 2</th>
                      <th scope="col">Medición 3</th>
                      <th scope="col">Valor final</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sites
                      .filter((entry) => entry.group === group)
                      .map((entry) => {
                        const stored = currentMeasurements.get(entry.site);
                        const label = `${entry.label} (${entry.unit})`;
                        return (
                          <tr key={entry.site}>
                            <th scope="row" className="font-normal">
                              {entry.label}{" "}
                              <span className="text-small text-nf-gris-texto">
                                {entry.unit}
                              </span>
                            </th>
                            {[
                              ["1", stored?.value_1],
                              ["2", stored?.value_2],
                              ["3", stored?.value_3],
                              ["final", stored?.final_value],
                            ].map(([part, value]) => (
                              <td key={part}>
                                <input
                                  className="nf-field"
                                  name={`${entry.site}__${part}`}
                                  aria-label={`${label}, ${
                                    part === "final"
                                      ? "valor final"
                                      : `medición ${part}`
                                  }`}
                                  inputMode="decimal"
                                  defaultValue={localNumeric(
                                    value as number | null | undefined,
                                  )}
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          <p className="text-small text-nf-gris-texto">
            El valor final se elige a mano. El promedio o la mediana automáticos
            quedan desactivados hasta validar el protocolo con la profesional.
          </p>
          <ClinicalText
            name="observations"
            label="Observaciones"
            value={current?.observations}
          />
        </fieldset>
      </ClinicalTextForm>
      <Report
        client={client}
        organizationId={organizationId}
        patientId={patientId}
        assessments={assessments}
        measurements={measurements}
        results={results}
      />

      {current && (
        <Composition
          key={current.id}
          client={client}
          organizationId={organizationId}
          patientId={patientId}
          assessmentId={current.id}
          readOnly={readOnly}
        />
      )}
    </div>
  );
}

type Row = {
  site: string;
  values: (number | null)[];
  final: number | null;
  empty: boolean;
};

function readMeasurements(form: FormData): Row[] {
  return sites.map((entry) => {
    const read = (part: string) => {
      const text = readNumeric(
        form,
        `${entry.site}__${part}`,
        `${entry.label.toLowerCase()} (${part === "final" ? "valor final" : `medición ${part}`})`,
      );
      return text === null ? null : Number(text);
    };
    const values = [read("1"), read("2"), read("3")];
    const final = read("final");
    const empty = final === null && values.every((value) => value === null);
    if (final === null && !empty)
      throw new FormValidationError(
        `Elegí el valor final de ${entry.label.toLowerCase()}.`,
      );
    return { site: entry.site, values, final, empty };
  });
}

function FinalizeButton({
  client,
  assessmentId,
  onDone,
}: {
  client: AuthClient;
  assessmentId: string;
  onDone: () => Promise<void>;
}) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  return (
    <div>
      <Button
        variant="secondary"
        disabled={state === "busy"}
        onClick={async () => {
          if (
            !window.confirm(
              "Al finalizar, la evaluación queda en solo lectura. ¿Finalizar?",
            )
          )
            return;
          setState("busy");
          const { error } = await client.rpc("finalizar_antropometria", {
            p_assessment_id: assessmentId,
          });
          if (error) return setState("error");
          setState("idle");
          await onDone();
        }}
      >
        Finalizar evaluación
      </Button>
      {state === "error" && (
        <p role="alert" className="text-estado-error">
          No pudimos finalizar la evaluación.
        </p>
      )}
    </div>
  );
}

const skinfoldLabels: Record<string, string> = {
  triceps: "tríceps",
  subescapular: "subescapular",
  supraespinal: "supraespinal",
  abdominal: "abdominal",
  muslo_anterior: "muslo anterior",
  pantorrilla_medial: "pantorrilla medial",
  biceps: "bíceps",
  cresta_iliaca: "cresta ilíaca",
};

function Derived({
  assessment,
  measurements,
}: {
  assessment: Tables<"anthropometry_assessments">;
  measurements: Map<string, Tables<"anthropometry_measurements">>;
}) {
  const skinfolds = Object.fromEntries(
    Object.keys(skinfoldLabels).map((name) => [
      name,
      {
        value: measurements.get(`pliegue_${name}`)?.final_value ?? null,
        unit: "mm",
      },
    ]),
  );
  const notes = [
    ["Σ6", false],
    ["Σ8", true],
  ].flatMap(([label, eight]) => {
    const missing = missingSkinfolds(skinfolds, eight as boolean);
    return missing.length
      ? [
          `Falta el pliegue ${missing.map((name) => skinfoldLabels[name]).join(", ")}: la ${label} no se calcula.`,
        ]
      : [];
  });
  return (
    <Card>
      <h3 className="text-h3 font-bold">Cálculos de la evaluación</h3>
      <dl className="mt-2 grid gap-2 md:grid-cols-4">
        <div>
          <dt>IMC</dt>
          <dd>{formatClinical(assessment.bmi, "imc")}</dd>
        </div>
        <div>
          <dt>ICC (cintura/cadera)</dt>
          <dd>{formatClinical(assessment.waist_hip_ratio, "icc")}</dd>
        </div>
        <div>
          <dt>Σ6 pliegues</dt>
          <dd>
            {formatClinical(assessment.sum_6_skinfolds_mm, "pliegue", {
              unit: "mm",
            })}
          </dd>
        </div>
        <div>
          <dt>Σ8 pliegues</dt>
          <dd>
            {formatClinical(assessment.sum_8_skinfolds_mm, "pliegue", {
              unit: "mm",
            })}
          </dd>
        </div>
      </dl>
      {notes.map((note) => (
        <p key={note} className="mt-2 text-small text-nf-gris-texto">
          {note}
        </p>
      ))}
    </Card>
  );
}
