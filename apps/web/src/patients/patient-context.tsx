import { Card, EmptyState } from "@nutrifree/ui";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ExportHistoryButton } from "../audit/export-history";
import { Link, Outlet, useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import { rememberPatient } from "../views/selected-patient";

const statuses: Record<string, string> = {
  activo: "Activo",
  seguimiento: "Seguimiento",
  alta: "Alta",
  inactivo: "Inactivo",
  archivado: "Archivado",
};

export function PatientContext({
  client,
  organizationId,
  administrative,
}: {
  client: AuthClient;
  organizationId: string;
  administrative: boolean;
}) {
  const { patientId } = useParams();
  return (
    <PatientScope
      key={`${organizationId}:${patientId}`}
      client={client}
      organizationId={organizationId}
      patientId={patientId}
      administrative={administrative}
    />
  );
}

function PatientScope({
  client,
  organizationId,
  patientId,
  administrative,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string | undefined;
  administrative: boolean;
}) {
  const [clinicalCache] = useState(() => new QueryClient());
  useEffect(() => () => clinicalCache.clear(), [clinicalCache]);
  return (
    <QueryClientProvider client={clinicalCache}>
      <PatientFrame
        client={client}
        organizationId={organizationId}
        patientId={patientId}
        administrative={administrative}
      />
    </QueryClientProvider>
  );
}

function PatientFrame({
  client,
  organizationId,
  patientId,
  administrative,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string | undefined;
  administrative: boolean;
}) {
  useEffect(() => {
    if (patientId) rememberPatient(organizationId, patientId);
  }, [organizationId, patientId]);
  const patient = useQuery({
    queryKey: ["patient-context", organizationId, patientId],
    retry: false,
    queryFn: async ({ signal }) => {
      if (
        !patientId ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(patientId)
      )
        return null;
      const { data, error } = await client
        .from("v_patient_list")
        .select(
          "id, first_name, last_name, age_years, status, last_consultation_on",
        )
        .eq("organization_id", organizationId)
        .eq("id", patientId)
        .abortSignal(signal)
        .maybeSingle();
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
          action={<Link to="/pacientes">Volver a Pacientes</Link>}
        />
        {patient.isError && (
          <button
            className="nf-button nf-button-secondary mt-3"
            onClick={() => void patient.refetch()}
          >
            Reintentar
          </button>
        )}
      </Card>
    );

  const { first_name, last_name, age_years, status } = patient.data;
  return (
    <>
      <section aria-label="Paciente actual" className="patient-bar">
        <p>
          <strong>
            {first_name} {last_name}
          </strong>
          {age_years == null ? "" : ` · ${age_years} años`}
          {status ? ` · ${statuses[status] ?? ""}` : ""}
        </p>
        <p>
          {!administrative && patientId && (
            <ExportHistoryButton client={client} patientId={patientId} />
          )}{" "}
          <Link to="/pacientes">Cambiar paciente</Link>
        </p>
      </section>
      <Outlet />
    </>
  );
}
