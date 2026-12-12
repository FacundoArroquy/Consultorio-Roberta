import { useQuery } from "@tanstack/react-query";
import type { AuthClient } from "../auth/client";
import type { EvolutionRow } from "./evolution-indicators";

export function useEvolutionRows(
  client: AuthClient,
  organizationId: string,
  patientId: string,
) {
  return useQuery({
    queryKey: ["patient-evolution", organizationId, patientId],
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("v_patient_evolution")
        .select("*")
        .match({ organization_id: organizationId, patient_id: patientId })
        .order("consultation_at", { ascending: true })
        .abortSignal(signal);
      if (error) throw error;
      return data.flatMap((row) =>
        row.consultation_id && row.consultation_on ? [row as EvolutionRow] : [],
      );
    },
  });
}
