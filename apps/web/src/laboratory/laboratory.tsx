import { Button, Card, EmptyState, formatDate } from "@nutrifree/ui";
import { useState } from "react";
import { useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import { AnalyteView } from "./analyte-view";
import { useLaboratory } from "./laboratory-data";
import { StudyForm } from "./study-form";

function todayInBuenosAires() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

export function Laboratory({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const query = useLaboratory(client, organizationId, patientId);
  const [feedback, setFeedback] = useState<string>();

  if (query.isPending) return <p role="status">Cargando estudios…</p>;
  if (!query.data)
    return (
      <Card>
        <EmptyState title="No pudimos cargar los estudios" />
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Reintentar
        </Button>
      </Card>
    );
  const { studies, results, analytes, documents, patientName } = query.data;

  async function openFile(path: string) {
    setFeedback(undefined);
    const { data, error } = await client.storage
      .from("patient-files")
      .createSignedUrl(path, 60);
    if (error) {
      setFeedback("El enlace venció por seguridad. Volvé a abrir el archivo.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener");
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h3 className="text-h3 font-bold">Estudios de laboratorio</h3>
        {studies.length === 0 && (
          <p>
            No hay estudios cargados. Podés subir el PDF del laboratorio y
            cargar los valores que te interesen seguir.
          </p>
        )}
        <ul className="space-y-2">
          {studies.map((study) => {
            const count = results.filter(
              (entry) => entry.study_id === study.id,
            ).length;
            const files = documents.filter(
              (entry) => entry.laboratory_study_id === study.id,
            );
            return (
              <li
                key={study.id}
                className="flex flex-wrap items-center gap-3 border-b border-nf-linea pb-2"
              >
                <span>
                  <strong>{formatDate(study.extracted_on)}</strong>
                  {study.laboratory_name ? ` · ${study.laboratory_name}` : ""}
                  {study.study_type ? ` · ${study.study_type}` : ""} · {count}{" "}
                  {count === 1 ? "resultado" : "resultados"}
                </span>
                {files.map((file) => (
                  <Button
                    key={file.id}
                    variant="secondary"
                    aria-label={`Ver archivo original del estudio del ${formatDate(study.extracted_on)}`}
                    onClick={() => void openFile(file.storage_path)}
                  >
                    Ver archivo original
                  </Button>
                ))}
              </li>
            );
          })}
        </ul>
        {feedback && <p role="alert">{feedback}</p>}
      </Card>
      <AnalyteView
        studies={studies}
        results={results}
        analytes={analytes}
        patientName={patientName}
      />
      <StudyForm
        client={client}
        organizationId={organizationId}
        patientId={patientId}
        analytes={analytes}
        results={results}
        today={todayInBuenosAires()}
      />
    </div>
  );
}
