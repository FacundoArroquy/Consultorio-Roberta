import { Button, Card, Input, formatDateTime } from "@nutrifree/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import { headerFromConfig } from "./report-model";
import type {
  ReportHeader,
  ReportType,
  TableReportSnapshot,
} from "./report-model";

const BUCKET = "patient-files";

async function sha256(blob: Blob) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await blob.arrayBuffer(),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function todayInBuenosAires() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

export type ReportItem = { id: string; label: string };

/**
 * Generador común: elegir qué se comparte, ajustar el encabezado, generar el PDF A4,
 * guardarlo como versión inmutable y descargar las versiones anteriores.
 */
export function ReportPanel({
  client,
  organizationId,
  patientId,
  reportType,
  heading,
  items,
  build,
  empty,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string;
  reportType: ReportType;
  heading: string;
  items: ReportItem[];
  build: (input: {
    selected: string[];
    header: ReportHeader;
    patientName: string;
    generatedOn: string;
  }) => TableReportSnapshot;
  empty: string;
}) {
  const cache = useQueryClient();
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [headerEdits, setHeaderEdits] = useState<Partial<ReportHeader>>({});
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string }>();

  const context = useQuery({
    queryKey: ["report-context", organizationId, patientId],
    queryFn: async ({ signal }) => {
      const [patient, organization] = await Promise.all([
        client
          .from("v_patient_list")
          .select("first_name, last_name")
          .eq("organization_id", organizationId)
          .eq("id", patientId)
          .abortSignal(signal)
          .maybeSingle(),
        client
          .from("organizations")
          .select("report_header")
          .eq("id", organizationId)
          .abortSignal(signal)
          .single(),
      ]);
      if (patient.error || organization.error)
        throw patient.error ?? organization.error;
      return {
        patientName: patient.data
          ? `${patient.data.first_name} ${patient.data.last_name}`
          : "",
        header: headerFromConfig(organization.data.report_header),
      };
    },
  });
  const versionsKey = [
    "report-versions",
    organizationId,
    patientId,
    reportType,
  ];
  const versions = useQuery({
    queryKey: versionsKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("report_versions")
        .select(
          "id, version_number, created_at, storage_path, author:profiles!created_by(full_name)",
        )
        .eq("patient_id", patientId)
        .eq("report_type", reportType)
        .order("version_number", { ascending: false })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });

  const header: ReportHeader | null = context.data
    ? { ...context.data.header, ...headerEdits }
    : null;
  const selected = items
    .filter((item) => !skipped.has(item.id))
    .map((item) => item.id);

  async function generate() {
    if (!header || !context.data) return;
    setFeedback(undefined);
    setBusy(true);
    try {
      const snapshot = build({
        selected,
        header,
        patientName: context.data.patientName,
        generatedOn: todayInBuenosAires(),
      });
      const { renderTableReport } = await import("./generic-pdf");
      const file = await renderTableReport(snapshot);
      const id = crypto.randomUUID();
      const path = `${organizationId}/${patientId}/informe-${id}.pdf`;
      const upload = await client.storage.from(BUCKET).upload(path, file, {
        contentType: "application/pdf",
        upsert: false,
      });
      if (upload.error) throw upload.error;
      const registration = await client.rpc("registrar_informe", {
        p_id: id,
        p_patient_id: patientId,
        p_report_type: reportType,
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
    const { data, error } = await client.storage
      .from(BUCKET)
      .createSignedUrl(path, 60, { download: `${reportType}-v${number}.pdf` });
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
      value={header?.[key] ?? ""}
      onChange={(event) =>
        setHeaderEdits({ ...headerEdits, [key]: event.target.value })
      }
    />
  );

  return (
    <Card className="space-y-4">
      <h3 className="text-h3 font-bold">{heading}</h3>
      {!items.length ? (
        <p>{empty}</p>
      ) : (
        <>
          <fieldset className="flex flex-wrap gap-x-6">
            <legend className="font-bold">Qué incluir</legend>
            {items.map((item) => (
              <label
                key={item.id}
                className="flex min-h-touch items-center gap-2"
              >
                <input
                  type="checkbox"
                  checked={!skipped.has(item.id)}
                  onChange={() => {
                    const next = new Set(skipped);
                    if (!next.delete(item.id)) next.add(item.id);
                    setSkipped(next);
                  }}
                />
                {item.label}
              </label>
            ))}
          </fieldset>
          {header && (
            <fieldset className="grid gap-3 md:grid-cols-2">
              <legend className="font-bold">Encabezado</legend>
              {field("professional", "Profesional")}
              {field("license", "Matrícula")}
              {field("certification", "Certificación")}
              {field("social", "Redes")}
            </fieldset>
          )}
          <p className="text-small text-nf-gris-texto">
            El PDF guarda una copia de los datos elegidos al momento de
            generarlo: si después cambian, esa versión no se modifica.
          </p>
          <Button
            disabled={busy || !selected.length || !header || !context.data}
            onClick={() => void generate()}
          >
            {busy ? "Generando…" : "Generar PDF y guardar versión"}
          </Button>
        </>
      )}
      {feedback && (
        <p role={feedback.ok ? "status" : "alert"}>{feedback.text}</p>
      )}
      <section className="space-y-2" aria-label={`Versiones de ${heading}`}>
        <h4 className="font-bold">Versiones entregadas</h4>
        {versions.isError && (
          <p role="alert">No pudimos cargar las versiones.</p>
        )}
        {versions.data?.length === 0 && (
          <p>Todavía no generaste ningún informe de este tipo.</p>
        )}
        <ul className="space-y-2">
          {versions.data?.map((version) => (
            <li key={version.id} className="flex flex-wrap items-center gap-3">
              <span>
                Versión {version.version_number} ·{" "}
                {formatDateTime(version.created_at)}
                {version.author?.full_name && ` · ${version.author.full_name}`}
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
          ))}
        </ul>
      </section>
    </Card>
  );
}
