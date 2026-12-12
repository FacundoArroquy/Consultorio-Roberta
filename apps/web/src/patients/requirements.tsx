import { Input, formatClinical } from "@nutrifree/ui";
import { useQueryClient } from "@tanstack/react-query";
import type { Database } from "@nutrifree/types";
import type { AuthClient } from "../auth/client";
import { localNumeric, readNumeric } from "./clinical-number";
import {
  ClinicalText,
  ClinicalTextForm,
  optionalText,
} from "./clinical-text-form";

const inputs = [
  ["energy_kcal_day", "VCT (kcal/día)", false],
  ["protein_g_day", "Proteínas (g/día)", true],
  ["carbs_g_day", "Hidratos disponibles (g/día)", true],
  ["fat_g_day", "Grasas (g/día)", true],
  ["fiber_g_day", "Fibra (g/día)", true],
  ["reference_weight_kg", "Peso de referencia (kg)", false],
] as const;

export function Requirements({
  client,
  consultation,
  suggestedWeight,
}: {
  client: AuthClient;
  consultation: Database["public"]["Tables"]["consultations"]["Row"];
  suggestedWeight?: number | null;
}) {
  const cache = useQueryClient();
  const { id, organization_id, patient_id } = consultation;
  const readOnly = consultation.status === "finalizada";
  const shares = [
    [
      "Proteínas",
      consultation.protein_g_per_kg,
      consultation.protein_pct_energy,
    ],
    [
      "Hidratos disponibles",
      consultation.carbs_g_per_kg,
      consultation.carbs_pct_energy,
    ],
    ["Grasas", consultation.fat_g_per_kg, consultation.fat_pct_energy],
  ] as const;
  const { protein_g_day, carbs_g_day, fat_g_day, energy_kcal_day } =
    consultation;
  const difference =
    protein_g_day != null &&
    carbs_g_day != null &&
    fat_g_day != null &&
    energy_kcal_day != null
      ? protein_g_day * 4 + carbs_g_day * 4 + fat_g_day * 9 - energy_kcal_day
      : null;

  return (
    <details className="space-y-3 rounded-control border border-nf-linea p-3">
      <summary className="cursor-pointer font-bold">
        Requerimientos nutricionales
      </summary>
      {readOnly ? (
        <dl className="grid gap-4 sm:grid-cols-3">
          {inputs.map(([key, label]) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{formatClinical(consultation[key])}</dd>
            </div>
          ))}
          <div>
            <dt>Hidratación</dt>
            <dd>{consultation.hydration || "—"}</dd>
          </div>
          <div>
            <dt>Objetivos y observaciones</dt>
            <dd>{consultation.requirements_notes || "—"}</dd>
          </div>
        </dl>
      ) : (
        <ClinicalTextForm
          label="Guardar requerimientos"
          save={async (form) => {
            const fields = Object.fromEntries(
              inputs.map(([name, label, allowZero]) => {
                const value = readNumeric(form, name, label, { allowZero });
                return [name, value === null ? null : Number(value)];
              }),
            );
            const { error } = await client
              .from("consultations")
              .update({
                ...fields,
                hydration: optionalText(form, "hydration"),
                requirements_notes: optionalText(form, "requirements_notes"),
              })
              .match({ id, organization_id, patient_id })
              .select("id")
              .single();
            if (error) throw error;
            await cache.invalidateQueries({
              queryKey: ["consultations", organization_id, patient_id],
            });
          }}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            {inputs.map(([key, label]) => (
              <Input
                key={key}
                name={key}
                label={label}
                inputMode="decimal"
                defaultValue={localNumeric(consultation[key])}
                hint={
                  key === "reference_weight_kg" && suggestedWeight != null
                    ? `Peso medido: ${localNumeric(suggestedWeight)} kg. Ingresá el peso que querés usar.`
                    : undefined
                }
              />
            ))}
          </div>
          <ClinicalText
            name="hydration"
            label="Hidratación"
            value={consultation.hydration}
          />
          <ClinicalText
            name="requirements_notes"
            label="Objetivos y observaciones"
            value={consultation.requirements_notes}
          />
        </ClinicalTextForm>
      )}
      <dl className="grid gap-4 sm:grid-cols-3">
        {shares.map(([label, perKg, pct]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {formatClinical(perKg, "laboratorio", {
                reportDecimals: 2,
                unit: "g/kg/día",
              })}{" "}
              ·{" "}
              {formatClinical(pct, "laboratorio", {
                reportDecimals: 1,
                unit: "%",
              })}
            </dd>
          </div>
        ))}
      </dl>
      {difference !== null && Math.abs(difference) > 1e-9 && (
        <p role="status">
          Diferencia entre la energía de los macronutrientes y el VCT ingresado:{" "}
          {formatClinical(difference, "numero", { unit: "kcal/día" })}.
        </p>
      )}
    </details>
  );
}
