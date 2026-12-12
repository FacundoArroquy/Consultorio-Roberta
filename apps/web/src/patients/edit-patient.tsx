import { Button, Card, EmptyState } from "@nutrifree/ui";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import { NewPatient } from "./new-patient";

export function EditPatient({
  client,
  organizationId,
  userId,
}: {
  client: AuthClient;
  organizationId: string;
  userId: string;
}) {
  const { patientId } = useParams();
  const patient = useQuery({
    queryKey: ["patient-edit", organizationId, patientId],
    queryFn: async ({ signal }) => {
      if (!patientId) return null;
      const { data, error } = await client
        .from("patients")
        .select(
          "*, profile:profiles!patients_responsible_professional_id_fkey(full_name)",
        )
        .eq("organization_id", organizationId)
        .eq("id", patientId)
        .abortSignal(signal)
        .maybeSingle();
      if (error?.code === "22P02") return null;
      if (error) throw error;
      return data;
    },
  });

  if (patient.isPending) return <p role="status">Cargando paciente…</p>;
  if (!patient.data)
    return (
      <Card>
        <EmptyState
          title={
            patient.isError
              ? "No pudimos cargar el paciente"
              : "No encontramos este paciente"
          }
          action={
            patient.isError ? (
              <Button onClick={() => void patient.refetch()}>Reintentar</Button>
            ) : (
              <Link to="/pacientes">Volver a Pacientes</Link>
            )
          }
        />
      </Card>
    );

  const { profile, ...existing } = patient.data;
  return (
    <NewPatient
      client={client}
      organizationId={organizationId}
      userId={userId}
      selfAssignment={false}
      existing={{ ...existing, professionalName: profile?.full_name ?? null }}
    />
  );
}
