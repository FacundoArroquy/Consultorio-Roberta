import type { TablesUpdate } from "@nutrifree/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";

export type PatientProps = {
  client: AuthClient;
  organizationId: string;
  patientId: string;
};

export type Text = Record<string, string>;
export type LabRecord = { fecha: string; valores: Text };

/** Las columnas jsonb se leen como texto: cualquier otra cosa se ignora. */
export function asText(value: unknown): Text {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

export function asRows(value: unknown): Text[] {
  return Array.isArray(value) ? value.map(asText) : [];
}

export function asLabs(value: unknown): LabRecord[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry: { fecha?: unknown; valores?: unknown }) => ({
    fecha: typeof entry?.fecha === "string" ? entry.fecha : "",
    valores: asText(entry?.valores),
  }));
}

export function usePatientRecord({
  client,
  organizationId,
  patientId,
}: PatientProps) {
  const cache = useQueryClient();
  const queryKey = ["record", organizationId, patientId];
  const query = useQuery({
    queryKey,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const [patient, history] = await Promise.all([
        client
          .from("patients")
          .select("first_name, last_name, birth_date, phone")
          .eq("organization_id", organizationId)
          .eq("id", patientId)
          .abortSignal(signal)
          .single(),
        client
          .from("clinical_histories")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("patient_id", patientId)
          .abortSignal(signal)
          .maybeSingle(),
      ]);
      if (patient.error || history.error) throw patient.error ?? history.error;
      return { patient: patient.data, history: history.data };
    },
  });

  async function save(patch: TablesUpdate<"clinical_histories">) {
    const { error } = await client
      .from("clinical_histories")
      .upsert(
        { ...patch, organization_id: organizationId, patient_id: patientId },
        { onConflict: "patient_id" },
      );
    if (error) throw error;
    await cache.invalidateQueries({ queryKey });
  }

  return { query, save };
}

/** Estado de un guardado: mensaje para mostrar junto al botón. */
export function useSaving() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(action: () => Promise<void>, done = "Guardado.") {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(done);
      return true;
    } catch {
      setMessage("No pudimos guardar. Tus cambios siguen en pantalla.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, setMessage, run };
}
