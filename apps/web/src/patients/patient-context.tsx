import { formatDate, Card, EmptyState } from "@nutrifree/ui";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ExportHistoryButton } from "../audit/export-history";
import { Link, NavLink, Outlet, useParams } from "react-router";
import type { AuthClient } from "../auth/client";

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

  const { first_name, last_name, age_years, status, last_consultation_on } =
    patient.data;
  return (
    <>
      <section
        aria-label="Paciente actual"
        className="sticky top-0 z-10 mb-4 space-y-2 border-b border-nf-linea bg-nf-blanco p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-h2 font-bold wrap-anywhere">
              {first_name} {last_name}
            </h2>
            <p className="flex flex-wrap items-center gap-2">
              <span>
                {age_years == null
                  ? "—"
                  : `${age_years} ${age_years === 1 ? "año" : "años"}`}
              </span>
              <span className="rounded-control bg-nf-sistema px-2 py-1">
                {status ? (statuses[status] ?? "—") : "—"}
              </span>
            </p>
            {!administrative && (
              <p className="text-small text-nf-gris-texto">
                Última consulta: {formatDate(last_consultation_on)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-start gap-2">
            {!administrative && patientId && (
              <ExportHistoryButton client={client} patientId={patientId} />
            )}
            <Link
              to="/pacientes"
              className="nf-button nf-button-secondary no-underline"
            >
              Cambiar paciente
            </Link>
          </div>
        </div>
        {!administrative && (
          <nav aria-label="Secciones del paciente">
            <NavLink
              to={`/pacientes/${patientId}/ficha`}
              end
              className="inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Ficha
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/ficha/tratamientos`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Medicación y suplementos
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/ficha/anamnesis`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Anamnesis
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/ficha/criterio`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Criterio profesional
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/consultas`}
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Consultas
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/evolucion`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Evolución
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/antropometria`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Antropometría
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/estudios`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Estudios
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/documentos`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Documentos
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/planes`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Planes
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/intercambios`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Intercambios
            </NavLink>
            <NavLink
              to={`/pacientes/${patientId}/carnet`}
              end
              className="ml-4 inline-flex min-h-touch items-center font-bold aria-[current=page]:border-b-3"
            >
              Carnet
            </NavLink>
          </nav>
        )}
      </section>
      <Outlet />
    </>
  );
}
