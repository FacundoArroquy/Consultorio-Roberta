import { Button, Card, EmptyState, formatDate } from "@nutrifree/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import { sortExchanges } from "./exchanges-logic";
import { statusLabels } from "./plans-logic";

const BUCKET = "patient-files";

/** Registro de la distribución de intercambios calculada fuera. No es calculadora ni duplica datos de Planes. */
export function Exchanges({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const [error, setError] = useState<string>();
  const query = useQuery({
    queryKey: ["exchanges", organizationId, patientId],
    queryFn: async ({ signal }) => {
      const scope = { organization_id: organizationId, patient_id: patientId };
      const [versions, plans, documents] = await Promise.all([
        client
          .from("nutrition_plan_versions")
          .select(
            "id, plan_id, version_number, status, plan_date, exchanges_distribution, exchanges_document_id",
          )
          .match(scope)
          .is("archived_at", null)
          .abortSignal(signal),
        client
          .from("nutrition_plans")
          .select("id, title")
          .match(scope)
          .abortSignal(signal),
        client
          .from("documents")
          .select("id, title, storage_path")
          .match(scope)
          .eq("document_type", "intercambios")
          .abortSignal(signal),
      ]);
      if (versions.error || plans.error || documents.error)
        throw versions.error ?? plans.error ?? documents.error;
      return {
        versions: sortExchanges(versions.data),
        titles: new Map(plans.data.map((plan) => [plan.id, plan.title])),
        files: new Map(documents.data.map((entry) => [entry.id, entry])),
      };
    },
  });

  async function open(path: string, name: string) {
    setError(undefined);
    const { data, error: failure } = await client.storage
      .from(BUCKET)
      .createSignedUrl(path, 60, {
        download: `${name}.${path.split(".").at(-1)}`,
      });
    if (failure) {
      setError("El enlace venció por seguridad. Volvé a abrir el documento.");
      return;
    }
    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.rel = "noopener";
    link.click();
  }

  if (query.isPending) return <p role="status">Cargando intercambios…</p>;
  if (!query.data)
    return (
      <Card>
        <p role="alert">No pudimos cargar los intercambios.</p>
        <Button onClick={() => void query.refetch()}>Reintentar</Button>
      </Card>
    );
  const { versions, titles, files } = query.data;

  return (
    <Card className="space-y-3">
      <h3 className="text-h3 font-bold">Intercambios</h3>
      <p className="text-small text-nf-gris-texto">
        Registro de la distribución calculada fuera del sistema. Se carga junto
        con el plan, en{" "}
        <Link to={`/pacientes/${patientId}/planes`}>Planes</Link>.
      </p>
      {error && <p role="alert">{error}</p>}
      {versions.length === 0 && (
        <EmptyState title="No hay distribuciones registradas. Se cargan junto con el plan." />
      )}
      <ul className="space-y-4">
        {versions.map((version) => {
          const file = version.exchanges_document_id
            ? files.get(version.exchanges_document_id)
            : undefined;
          return (
            <li
              key={version.id}
              className="space-y-1 border-t border-nf-linea pt-3"
            >
              <p>
                <strong>{formatDate(version.plan_date)}</strong> ·{" "}
                {titles.get(version.plan_id) ?? "Plan"} · versión{" "}
                {version.version_number} ·{" "}
                <span className="rounded-control bg-nf-sistema px-2 py-1">
                  {statusLabels[version.status]}
                </span>
              </p>
              {version.exchanges_distribution && (
                <p className="whitespace-pre-wrap">
                  {version.exchanges_distribution}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                {file && (
                  <Button
                    variant="secondary"
                    aria-label={`Descargar ${file.title}`}
                    onClick={() => void open(file.storage_path, file.title)}
                  >
                    Descargar archivo
                  </Button>
                )}
                <Link to={`/pacientes/${patientId}/planes`}>Abrir plan</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
