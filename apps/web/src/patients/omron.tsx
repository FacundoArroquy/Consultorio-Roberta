import { Input, Select, formatClinical, formatDate } from "@nutrifree/ui";
import { birthDateToIso } from "@nutrifree/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthClient } from "../auth/client";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "./clinical-text-form";
import { localNumeric, readNumeric } from "./clinical-number";

export function Omron({
  client,
  organizationId,
  patientId,
  consultationId,
  date,
  weight,
  readOnly,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string;
  consultationId: string;
  date: string;
  weight?: number | null;
  readOnly: boolean;
}) {
  const cache = useQueryClient();
  const queryKey = ["omron", organizationId, patientId, consultationId];
  const identity = {
    organization_id: organizationId,
    patient_id: patientId,
    consultation_id: consultationId,
  };
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const [assessment, organization] = await Promise.all([
        client
          .from("bioimpedance_assessments")
          .select("*")
          .match(identity)
          .is("archived_at", null)
          .abortSignal(signal)
          .maybeSingle(),
        client
          .from("organizations")
          .select("bioimpedance_devices")
          .eq("id", organizationId)
          .abortSignal(signal)
          .single(),
      ]);
      if (assessment.error || organization.error)
        throw assessment.error ?? organization.error;
      const devices = organization.data?.bioimpedance_devices;
      const models = Array.isArray(devices)
        ? devices.flatMap((device) =>
            device &&
            typeof device === "object" &&
            "model" in device &&
            typeof device.model === "string"
              ? [device.model]
              : [],
          )
        : [];
      return { assessment: assessment.data, models: [...new Set(models)] };
    },
  });
  if (query.isPending) return <p role="status">Cargando medición Omron…</p>;
  if (!query.data)
    return <p role="alert">No pudimos cargar la medición Omron.</p>;
  const { assessment, models } = query.data;
  const storedModel = assessment?.device_model;
  const options =
    storedModel && !models.includes(storedModel)
      ? [...models, storedModel]
      : models;

  return (
    <details className="space-y-3 rounded-control border border-nf-linea p-3">
      <summary className="cursor-pointer font-bold">
        Bioimpedancia Omron
      </summary>
      {assessment && (
        <dl>
          <div>
            <dt>Equipo</dt>
            <dd>
              {assessment.device_model} · {formatDate(assessment.measured_on)}
            </dd>
          </div>
          <div>
            <dt>Masa grasa (estimación Omron)</dt>
            <dd>
              {formatClinical(assessment.fat_mass_kg, "composicionKg", {
                unit: "kg",
              })}
            </dd>
          </div>
          <div>
            <dt>Masa libre de grasa (estimación Omron)</dt>
            <dd>
              {formatClinical(assessment.fat_free_mass_kg, "composicionKg", {
                unit: "kg",
              })}
            </dd>
          </div>
          <div>
            <dt>Músculo esquelético</dt>
            <dd>
              {formatClinical(assessment.skeletal_muscle_pct, "porcentaje")}
            </dd>
          </div>
          <div>
            <dt>Nivel visceral</dt>
            <dd>{formatClinical(assessment.visceral_fat_level)}</dd>
          </div>
        </dl>
      )}
      {!options.length && !readOnly && (
        <p>
          Para registrar una medición, primero confirmá y configurá el modelo
          Omron de la organización.
        </p>
      )}
      {!assessment && readOnly && <p>Sin medición Omron.</p>}
      {!readOnly && options.length > 0 && (
        <ClinicalTextForm
          label="Guardar Omron"
          save={async (form) => {
            const model = optionalText(form, "device_model");
            const measuredOn = birthDateToIso(
              optionalText(form, "measured_on") ?? "",
            );
            const associatedWeight = readNumeric(
              form,
              "weight_kg",
              "peso asociado",
            );
            if (
              !model ||
              !options.includes(model) ||
              !measuredOn ||
              !associatedWeight
            )
              throw new FormValidationError(
                "Completá el modelo, la fecha y el peso asociado.",
              );
            const fields = {
              device_model: model,
              measured_on: measuredOn,
              weight_kg: Number(associatedWeight),
              body_fat_pct: numberOrNull(
                readNumeric(form, "body_fat_pct", "grasa corporal", {
                  allowZero: true,
                  max: 100,
                }),
              ),
              skeletal_muscle_pct: numberOrNull(
                readNumeric(
                  form,
                  "skeletal_muscle_pct",
                  "músculo esquelético",
                  { allowZero: true, max: 100 },
                ),
              ),
              visceral_fat_level: numberOrNull(
                readNumeric(form, "visceral_fat_level", "nivel visceral", {
                  allowZero: true,
                }),
              ),
              measurement_conditions: optionalText(
                form,
                "measurement_conditions",
              ),
              observations: optionalText(form, "observations"),
            };
            const result = assessment
              ? await client
                  .from("bioimpedance_assessments")
                  .update(fields)
                  .match(identity)
                  .eq("id", assessment.id)
                  .select("id")
                  .single()
              : await client
                  .from("bioimpedance_assessments")
                  .insert({ ...identity, ...fields });
            if (result.error) throw result.error;
            await cache.invalidateQueries({ queryKey });
          }}
        >
          <Select
            label="Modelo del equipo"
            name="device_model"
            defaultValue={storedModel ?? ""}
            required
          >
            <option value="">Elegí el modelo</option>
            {options.map((model) => (
              <option key={model}>{model}</option>
            ))}
          </Select>
          <Input
            label="Fecha Omron"
            name="measured_on"
            hint="DD/MM/AAAA"
            defaultValue={formatDate(assessment?.measured_on ?? date)}
            required
          />
          <Input
            label="Peso asociado (kg)"
            name="weight_kg"
            defaultValue={localNumeric(assessment?.weight_kg ?? weight)}
            inputMode="decimal"
            required
          />
          <Input
            label="Grasa corporal (%)"
            name="body_fat_pct"
            defaultValue={localNumeric(assessment?.body_fat_pct)}
            inputMode="decimal"
          />
          <Input
            label="Músculo esquelético (%)"
            name="skeletal_muscle_pct"
            defaultValue={localNumeric(assessment?.skeletal_muscle_pct)}
            inputMode="decimal"
          />
          <Input
            label="Nivel de grasa visceral"
            name="visceral_fat_level"
            defaultValue={localNumeric(assessment?.visceral_fat_level)}
            inputMode="decimal"
          />
          <ClinicalText
            name="measurement_conditions"
            label="Condiciones de medición"
            value={assessment?.measurement_conditions}
          />
          <ClinicalText
            name="observations"
            label="Observaciones Omron"
            value={assessment?.observations}
          />
        </ClinicalTextForm>
      )}
    </details>
  );
}

function numberOrNull(value: string | null) {
  return value === null ? null : Number(value);
}
