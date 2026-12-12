import {
  Button,
  Card,
  delta_abs,
  delta_pct,
  Input,
  Select,
  formatDate,
  formatClinical,
  formatDateTime,
  formatTime,
} from "@nutrifree/ui";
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
} from "./clinical-text-form";

import { Omron } from "./omron";
import { Requirements } from "./requirements";
import { localNumeric, readNumeric } from "./clinical-number";

import { ConsultationActions } from "./consultation-actions";

const consultationTypes = {
  primera: "Primera consulta",
  control: "Control",
  antropometria: "Antropometría",
  combinada: "Combinada",
  otro: "Otro",
};

const notes = [
  ["reason", "Motivo"],
  ["clinical_evolution", "Evolución clínica"],
  ["symptoms", "Síntomas"],
  ["adherence", "Adherencia"],
  ["difficulties", "Dificultades"],
  ["changes", "Cambios"],
  ["indications", "Indicaciones"],
  ["observations", "Observaciones"],
] as const;

const measurements = [
  ["weight_kg", "Peso (kg)"],
  ["height_cm", "Talla (cm)"],
  ["waist_cm", "Cintura (cm)"],
  ["hip_cm", "Cadera (cm)"],
  ["systolic_mmhg", "Presión sistólica (mmHg)", true],
  ["diastolic_mmhg", "Presión diastólica (mmHg)", true],
  ["heart_rate_bpm", "Frecuencia cardíaca (lpm)", true],
] as const;

export function Consultations({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "", consultaId } = useParams();
  const cache = useQueryClient();
  const [draftId, setDraftId] = useState(() => crypto.randomUUID());
  const [selected, setSelected] = useState<string | undefined>(consultaId);
  const queryKey = ["consultations", organizationId, patientId];
  const identity = { organization_id: organizationId, patient_id: patientId };
  const data = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const [consultations, body] = await Promise.all([
        client
          .from("consultations")
          .select("*")
          .match(identity)
          .is("archived_at", null)
          .order("consultation_at", { ascending: false })
          .abortSignal(signal),
        client
          .from("body_measurements")
          .select("*")
          .match(identity)
          .is("archived_at", null)
          .order("measured_on", { ascending: false })
          .order("created_at", { ascending: false })
          .abortSignal(signal),
      ]);
      if (consultations.error || body.error)
        throw consultations.error ?? body.error;
      return { consultations: consultations.data, body: body.data };
    },
  });
  if (data.isPending) return <p role="status">Cargando consultas…</p>;
  if (!data.data)
    return (
      <>
        <p role="alert">No pudimos cargar las consultas.</p>
        <Button onClick={() => void data.refetch()}>Reintentar</Button>
      </>
    );

  const consultation = data.data.consultations.find(
    ({ id }) => id === selected,
  );
  const editing = consultation?.id;
  const body = data.data.body.find(
    ({ consultation_id }) => consultation_id === editing,
  );
  const suggestedHeight = !consultation
    ? data.data.body.find(({ height_cm }) => height_cm !== null)?.height_cm
    : null;
  const clinicalDate = consultation
    ? new Date(consultation.consultation_at)
    : new Date();

  return (
    <div className="space-y-4">
      {consultaId && !consultation && selected === consultaId && (
        <p role="alert">
          No encontramos esa consulta. Elegí otra de la lista o empezá una
          nueva.
        </p>
      )}
      <div className="flex flex-wrap gap-4">
        <Button
          variant="secondary"
          onClick={() => {
            setSelected(undefined);
            setDraftId(crypto.randomUUID());
          }}
        >
          Nueva consulta
        </Button>
        <label className="block">
          Consulta guardada
          <select
            className="nf-field"
            value={editing ?? ""}
            onChange={(event) => setSelected(event.target.value || undefined)}
          >
            <option value="">Nueva consulta</option>
            {data.data.consultations.map((entry) => (
              <option value={entry.id} key={entry.id}>
                {formatDateTime(entry.consultation_at)} · {entry.status}
              </option>
            ))}
          </select>
        </label>
      </div>
      {consultation?.status === "finalizada" ? (
        <Card>
          <h2 className="text-h2 font-bold">
            Consulta finalizada · {formatDateTime(consultation.consultation_at)}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            {notes.map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd className="whitespace-pre-wrap">
                  {consultation[key] || "—"}
                </dd>
              </div>
            ))}
            {measurements.map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{formatClinical(body?.[key])}</dd>
              </div>
            ))}
          </dl>
        </Card>
      ) : (
        <ClinicalTextForm
          key={editing ?? draftId}
          label="Guardar borrador"
          save={async (form) => {
            const date = birthDateToIso(
              optionalText(form, "consultation_date") ?? "",
            );
            const time = optionalText(form, "consultation_time");
            const next = optionalText(form, "next_control_on");
            const nextControl = next ? birthDateToIso(next) : null;
            if (
              !date ||
              !time ||
              !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
              (next && (!nextControl || nextControl < date))
            )
              throw new FormValidationError(
                "Revisá la fecha y hora de la consulta y la fecha del próximo control.",
              );
            const content = {
              ...Object.fromEntries(
                notes.map(([key]) => [key, optionalText(form, key)]),
              ),
              consultation_at: `${date}T${time}:00-03:00`,
              consultation_type: optionalText(form, "consultation_type"),
              next_control_on: nextControl,
            };
            const physical = {
              ...Object.fromEntries(
                measurements.map(([key, title, integer]) => [
                  key,
                  readNumeric(form, key, title, { integer }),
                ]),
              ),
              observations: optionalText(form, "measurement_observations"),
            };
            const { data: id, error } = await client.rpc("guardar_consulta", {
              p_id: editing ?? draftId,
              p_organization_id: organizationId,
              p_patient_id: patientId,
              p_content: content,
              p_measurements:
                body || Object.values(physical).some((value) => value !== null)
                  ? physical
                  : null,
            });
            if (error) throw error;
            await cache.invalidateQueries({ queryKey });
            setSelected(id);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Fecha de consulta"
              name="consultation_date"
              hint="DD/MM/AAAA"
              defaultValue={formatDate(clinicalDate)}
              required
            />
            <Input
              label="Hora de consulta"
              name="consultation_time"
              type="time"
              defaultValue={formatTime(clinicalDate).replace(/ h$/, "")}
              required
            />
            <Select
              label="Tipo de consulta"
              name="consultation_type"
              defaultValue={consultation?.consultation_type ?? "primera"}
            >
              {Object.entries(consultationTypes).map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {notes.map(([key, label]) => (
              <ClinicalText
                key={key}
                name={key}
                label={label}
                value={consultation?.[key]}
              />
            ))}
            <Input
              label="Próximo control"
              name="next_control_on"
              hint="DD/MM/AAAA"
              defaultValue={
                consultation?.next_control_on
                  ? formatDate(consultation.next_control_on)
                  : ""
              }
            />
          </div>
          <h2 className="text-h2 font-bold">Mediciones corporales</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {measurements.map(([key, label, integer]) => (
              <Input
                key={key}
                name={key}
                label={label}
                inputMode={integer ? "numeric" : "decimal"}
                hint={
                  key === "height_cm" && suggestedHeight != null
                    ? "Talla anterior sugerida. Confirmala o editála."
                    : undefined
                }
                defaultValue={localNumeric(
                  key === "height_cm"
                    ? (body?.height_cm ?? suggestedHeight)
                    : body?.[key],
                )}
              />
            ))}
          </div>
          <ClinicalText
            name="measurement_observations"
            label="Observaciones de las mediciones"
            value={body?.observations}
          />
        </ClinicalTextForm>
      )}
      {consultation && (
        <ConsultationActions
          key={consultation.id}
          client={client}
          consultation={consultation}
          body={body}
        />
      )}
      {consultation && (
        <Omron
          key={consultation.id}
          client={client}
          organizationId={organizationId}
          patientId={patientId}
          consultationId={consultation.id}
          date={consultation.consultation_at}
          weight={body?.weight_kg}
          readOnly={consultation.status === "finalizada"}
        />
      )}
      {consultation && (
        <Requirements
          key={consultation.id}
          client={client}
          consultation={consultation}
          suggestedWeight={body?.weight_kg}
        />
      )}
      {consultation && body && (
        <Card>
          <h2 className="text-h2 font-bold">Diferencias entre consultas</h2>
          {(() => {
            const index = data.data.consultations.findIndex(
              ({ id }) => id === consultation.id,
            );
            const previous = data.data.consultations[index + 1];
            const first = data.data.consultations.at(-1);
            const baselines = [
              ["Primera consulta", first],
              ["Consulta anterior", previous],
            ] as const;
            const indicators = [
              ["weight_kg", "Peso", "kg"],
              ["waist_cm", "Cintura", "cm"],
              ["bmi", "IMC", "kg/m²"],
            ] as const;
            return baselines.map(([label, entry]) => {
              const baseline =
                entry?.id !== consultation.id &&
                data.data.body.find(
                  ({ consultation_id }) => consultation_id === entry?.id,
                );
              return (
                <div key={label}>
                  <h3 className="font-bold">{label}</h3>
                  <dl>
                    {indicators.map(([key, title, unit]) => {
                      const source = {
                        indicator: key,
                        unit,
                        methodId: key,
                        version: "v1",
                      };
                      const current = { ...source, value: body[key] };
                      const reference = baseline
                        ? { ...source, value: baseline[key] }
                        : null;
                      return (
                        <div key={key}>
                          <dt>{title}</dt>
                          <dd>
                            {formatClinical(
                              delta_abs(current, reference).value,
                              "numero",
                              { unit },
                            )}{" "}
                            ·{" "}
                            {formatClinical(
                              delta_pct(current, reference).value,
                              "variacionPorcentual",
                            )}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              );
            });
          })()}
        </Card>
      )}
      {consultation && (
        <dl className="grid gap-2 sm:grid-cols-3">
          <div>
            <dt>Edad en la consulta</dt>
            <dd>{formatClinical(consultation.age_years_at_consultation)}</dd>
          </div>
          <div>
            <dt>IMC</dt>
            <dd>{formatClinical(body?.bmi, "imc", { unit: "kg/m²" })}</dd>
          </div>
          <div>
            <dt>ICC</dt>
            <dd>{formatClinical(body?.waist_hip_ratio, "icc")}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
