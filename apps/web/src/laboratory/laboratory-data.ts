import { useQuery } from "@tanstack/react-query";
import type { AuthClient } from "../auth/client";

export function laboratoryKey(organizationId: string, patientId: string) {
  return ["laboratory", organizationId, patientId];
}

export function useLaboratory(
  client: AuthClient,
  organizationId: string,
  patientId: string,
) {
  return useQuery({
    queryKey: laboratoryKey(organizationId, patientId),
    queryFn: async ({ signal }) => {
      const scope = { organization_id: organizationId, patient_id: patientId };
      const [studies, results, analytes, documents, patient] =
        await Promise.all([
          client
            .from("laboratory_studies")
            .select("*")
            .match(scope)
            .is("archived_at", null)
            .order("extracted_on", { ascending: false })
            .abortSignal(signal),
          client
            .from("laboratory_results")
            .select("*")
            .match(scope)
            .is("archived_at", null)
            .abortSignal(signal),
          client
            .from("laboratory_analytes")
            .select("*")
            .eq("organization_id", organizationId)
            .is("archived_at", null)
            .order("name")
            .abortSignal(signal),
          client
            .from("documents")
            .select("id,title,storage_path,mime_type,laboratory_study_id")
            .match(scope)
            .eq("document_type", "estudio")
            .not("confirmed_at", "is", null)
            .is("archived_at", null)
            .abortSignal(signal),
          client
            .from("v_patient_list")
            .select("first_name, last_name")
            .eq("organization_id", organizationId)
            .eq("id", patientId)
            .abortSignal(signal)
            .maybeSingle(),
        ]);
      if (
        studies.error ||
        results.error ||
        analytes.error ||
        documents.error ||
        patient.error
      )
        throw (
          studies.error ??
          results.error ??
          analytes.error ??
          documents.error ??
          patient.error
        );
      return {
        patientName: patient.data
          ? `${patient.data.first_name} ${patient.data.last_name}`
          : "",
        studies: studies.data,
        results: results.data,
        analytes: analytes.data,
        documents: documents.data,
      };
    },
  });
}

export function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}
