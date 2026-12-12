import { Button } from "@nutrifree/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import {
  ClinicalText,
  ClinicalTextForm,
  optionalText,
} from "./clinical-text-form";

const fields = [
  ["nutritional_diagnosis", "Diagnóstico nutricional"],
  ["priorities", "Prioridades"],
  ["strategy", "Estrategia"],
  ["professional_objectives", "Objetivos profesionales"],
  ["observations", "Observaciones"],
] as const;

export function ProfessionalCriteria({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const cache = useQueryClient();
  const queryKey = ["professional-criteria", organizationId, patientId];
  const identity = { organization_id: organizationId, patient_id: patientId };
  const criteria = useQuery({
    queryKey,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("clinical_histories")
        .select(
          "nutritional_diagnosis,priorities,strategy,professional_objectives,observations",
        )
        .match(identity)
        .is("archived_at", null)
        .abortSignal(signal)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  if (criteria.isPending)
    return <p role="status">Cargando criterio profesional…</p>;
  if (criteria.isError)
    return (
      <>
        <p role="alert">No pudimos cargar el criterio profesional.</p>
        <Button onClick={() => void criteria.refetch()}>Reintentar</Button>
      </>
    );

  return (
    <ClinicalTextForm
      key={patientId}
      label="Guardar criterio profesional"
      save={async (form) => {
        const values = {
          nutritional_diagnosis: optionalText(form, "nutritional_diagnosis"),
          priorities: optionalText(form, "priorities"),
          strategy: optionalText(form, "strategy"),
          professional_objectives: optionalText(
            form,
            "professional_objectives",
          ),
          observations: optionalText(form, "observations"),
        };
        if (!criteria.data) {
          const { error } = await client
            .from("clinical_histories")
            .insert({ ...identity, ...values });
          if (!error) {
            cache.setQueryData(queryKey, values);
            return;
          }
          if (error.code !== "23505") throw error;
        }
        const { error } = await client
          .from("clinical_histories")
          .update(values)
          .match(identity)
          .is("archived_at", null)
          .select("id")
          .single();
        if (error) throw error;
        cache.setQueryData(queryKey, values);
      }}
    >
      {fields.map(([name, label]) => (
        <ClinicalText
          key={name}
          name={name}
          label={label}
          value={criteria.data?.[name]}
        />
      ))}
    </ClinicalTextForm>
  );
}
