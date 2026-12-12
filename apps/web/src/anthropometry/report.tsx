import {
  Button,
  Card,
  Input,
  Select,
  formatDate,
  formatDateTime,
} from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import { buildReportSnapshot, defaultHeader } from "./report-snapshot";
import type { ReportHeader } from "./report-snapshot";

const BUCKET = "patient-files";

function todayInBuenosAires() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

async function sha256(blob: Blob) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await blob.arrayBuffer(),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function Report({
  client,
  organizationId,
  patientId,
  assessments,
  measurements,
  results,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string;
  assessments: Tables<"anthropometry_assessments">[];
  measurements: Tables<"anthropometry_measurements">[];
  results: Tables<"anthropometry_results">[];
}) {
  const cache = useQueryClient();
  const finalized = assessments.filter(
    (entry) => entry.status === "finalizada",
  );
  const [assessmentId, setAssessmentId] = useState("");
  const [header, setHeader] = useState<ReportHeader>(defaultHeader);
  const [includeComparison, setIncludeComparison] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string }>();

  const context = useQuery({
    queryKey: ["anthropometry-report-context", organizationId, patientId],
    queryFn: async ({ signal }) => {
      const [patient, goals] = await Promise.all([
        client
          .from("v_patient_list")
          .select("first_name, last_name")
          .eq("organization_id", organizationId)
          .eq("id", patientId)
          .abortSignal(signal)
          .maybeSingle(),
        client
          .from("clinical_goals")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("patient_id", patientId)
          .eq("status", "activo")
          .is("archived_at", null)
          .abortSignal(signal),
      ]);
      if (patient.error || goals.error) throw patient.error ?? goals.error;
      return { patient: patient.data, goals: goals.data };
    },
  });
  const versionsKey = [
    "anthropometry-report-versions",
    organizationId,
    patientId,
  ];
  const versions = useQuery({
    queryKey: versionsKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("anthropometry_report_versions")
        .select(
          "id, version_number, assessment_id, created_at, storage_path, author:profiles!created_by(full_name)",
        )
        .eq("patient_id", patientId)
        .order("version_number", { ascending: false })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });

  const selected =
    finalized.find((entry) => entry.id === assessmentId) ?? finalized[0];

  async function generate() {
    if (!selected || !context.data?.patient) return;
    setFeedback(undefined);
    setBusy(true);
    try {
      const snapshot = buildReportSnapshot({
        patientName: `${context.data.patient.first_name} ${context.data.patient.last_name}`,
        assessment: selected,
        assessments,
        measurements,
        results,
        goals: context.data.goals,
        header,
        generatedOn: todayInBuenosAires(),
        includeComparison,
      });
      const { renderReportPdf } = await import("./report-pdf");
      const file = await renderReportPdf(snapshot);
      const id = crypto.randomUUID();
      const path = `${organizationId}/${patientId}/antropometria-${id}.pdf`;
      const upload = await client.storage.from(BUCKET).upload(path, file, {
        contentType: "application/pdf",
        upsert: false,
      });
      if (upload.error) throw upload.error;
      const registration = await client.rpc("registrar_informe_antropometria", {
        p_id: id,
        p_patient_id: patientId,
        p_assessment_id: selected.id,
        p_size: file.size,
        p_checksum: await sha256(file),
        p_snapshot: snapshot,
      });
      if (registration.error) throw registration.error;
      await cache.invalidateQueries({ queryKey: versionsKey });
      setFeedback({
        ok: true,
        text: `Informe generado y guardado (versión ${registration.data}).`,
      });
    } catch {
      setFeedback({
        ok: false,
        text: "No pudimos guardar el PDF. No se registró la entrega; probá de nuevo.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function download(path: string, number: number) {
    setFeedback(undefined);
    const { data, error } = await client.storage
      .from(BUCKET)
      .createSignedUrl(path, 60, {
        download: `informe-antropometrico-v${number}.pdf`,
      });
    if (error) {
      setFeedback({ ok: false, text: "No pudimos descargar el informe." });
      return;
    }
    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.rel = "noopener";
    link.click();
  }

  const field = (key: keyof ReportHeader, label: string) => (
    <Input
      label={label}
      value={header[key]}
      onChange={(event) => setHeader({ ...header, [key]: event.target.value })}
    />
  );

  return (
    <Card className="space-y-4">
      <h3 className="text-h3 font-bold">Informe A4 antropométrico</h3>
      {!finalized.length ? (
        <p>
          El informe se genera a partir de una evaluación finalizada. Todavía no
          hay ninguna.
        </p>
      ) : (
        <>
          <Select
            label="Evaluación del informe"
            value={selected?.id}
            onChange={(event) => setAssessmentId(event.target.value)}
          >
            {finalized.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {formatDate(entry.assessed_on)} · evaluación{" "}
                {entry.evaluation_number ?? "—"}
              </option>
            ))}
          </Select>
          <fieldset className="grid gap-3 md:grid-cols-2">
            <legend className="font-bold">Encabezado</legend>
            {field("professional", "Profesional")}
            {field("license", "Matrícula")}
            {field("certification", "Certificación")}
            {field("social", "Redes")}
          </fieldset>
          <label className="flex min-h-touch items-center gap-2">
            <input
              type="checkbox"
              checked={includeComparison}
              onChange={(event) => setIncludeComparison(event.target.checked)}
            />
            Incluir comparación con evaluaciones previas
          </label>
          <p className="text-small text-nf-gris-texto">
            Incluye mediciones, sumatorias, resultados con su método, objetivos
            activos y observaciones. No incluye somatotipo.
          </p>
          <Button
            disabled={busy || context.isPending || !context.data?.patient}
            onClick={() => void generate()}
          >
            {busy ? "Generando…" : "Generar PDF y guardar versión"}
          </Button>
        </>
      )}
      {feedback && (
        <p role={feedback.ok ? "status" : "alert"}>{feedback.text}</p>
      )}
      <section aria-labelledby="informe-versiones" className="space-y-2">
        <h4 id="informe-versiones" className="font-bold">
          Versiones entregadas
        </h4>
        <p className="text-small text-nf-gris-texto">
          Una corrección se guarda como una versión nueva; las anteriores no se
          modifican.
        </p>
        {versions.isError && (
          <p role="alert">No pudimos cargar las versiones.</p>
        )}
        {versions.data?.length === 0 && (
          <p>Todavía no entregaste ningún informe.</p>
        )}
        <ul className="space-y-2">
          {versions.data?.map((version) => {
            const own = assessments.find(
              (entry) => entry.id === version.assessment_id,
            );
            return (
              <li
                key={version.id}
                className="flex flex-wrap items-center gap-3"
              >
                <span>
                  Versión {version.version_number}
                  {own
                    ? ` · evaluación del ${formatDate(own.assessed_on)}`
                    : ""}{" "}
                  · {formatDateTime(version.created_at)}
                  {version.author?.full_name &&
                    ` · ${version.author.full_name}`}
                </span>
                <Button
                  variant="secondary"
                  aria-label={`Descargar la versión ${version.version_number}`}
                  onClick={() =>
                    void download(version.storage_path, version.version_number)
                  }
                >
                  Descargar
                </Button>
              </li>
            );
          })}
        </ul>
      </section>
    </Card>
  );
}
