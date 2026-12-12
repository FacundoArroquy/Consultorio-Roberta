import {
  Button,
  Card,
  EmptyState,
  Input,
  formatDate,
  formatDateTime,
} from "@nutrifree/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import {
  buildCarnetSnapshot,
  carnetColumns,
  NOTE_LIMIT,
} from "./carnet-snapshot";
import { useEvolutionRows } from "./evolution-data";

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

function CarnetData({
  client,
  organizationId,
  patientId,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string;
}) {
  const cache = useQueryClient();
  const evolution = useEvolutionRows(client, organizationId, patientId);
  const patient = useQuery({
    queryKey: ["carnet-patient", organizationId, patientId],
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("v_patient_list")
        .select("first_name, last_name")
        .eq("organization_id", organizationId)
        .eq("id", patientId)
        .abortSignal(signal)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const versionsKey = ["carnet-versions", organizationId, patientId];
  const versions = useQuery({
    queryKey: versionsKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("carnet_versions")
        .select(
          "id, version_number, created_at, storage_path, author:profiles!created_by(full_name)",
        )
        .eq("patient_id", patientId)
        .order("version_number", { ascending: false })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const [skippedRows, setSkippedRows] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [skippedColumns, setSkippedColumns] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string }>();

  if (evolution.isPending || patient.isPending)
    return <p role="status">Cargando carnet…</p>;
  if (!evolution.data || !patient.data)
    return (
      <div className="space-y-3">
        <p role="alert">No pudimos cargar los datos del carnet.</p>
        <Button
          onClick={() => {
            void evolution.refetch();
            void patient.refetch();
          }}
        >
          Reintentar
        </Button>
      </div>
    );

  const finalized = evolution.data.filter((row) => row.status === "finalizada");
  if (!finalized.length)
    return (
      <Card>
        <EmptyState
          title="Todavía no hay consultas finalizadas"
          icon={<FileText size={24} />}
        >
          El carnet se arma con las consultas finalizadas. Todavía no hay
          ninguna.
        </EmptyState>
      </Card>
    );

  const rows = finalized.filter((row) => !skippedRows.has(row.consultation_id));
  const columnIds = carnetColumns
    .map((column) => column.id)
    .filter((id) => !skippedColumns.has(id));
  const snapshot = buildCarnetSnapshot({
    patientName: `${patient.data.first_name} ${patient.data.last_name}`,
    rows,
    columnIds,
    notes,
    generatedOn: todayInBuenosAires(),
  });
  const toggle = (
    set: ReadonlySet<string>,
    update: (next: ReadonlySet<string>) => void,
    id: string,
  ) => {
    const next = new Set(set);
    if (!next.delete(id)) next.add(id);
    update(next);
  };

  async function generate() {
    setFeedback(undefined);
    setBusy(true);
    try {
      const { renderCarnetPdf } = await import("./carnet-pdf");
      const file = await renderCarnetPdf(snapshot);
      const id = crypto.randomUUID();
      const path = `${organizationId}/${patientId}/carnet-${id}.pdf`;
      const upload = await client.storage.from(BUCKET).upload(path, file, {
        contentType: "application/pdf",
        upsert: false,
      });
      if (upload.error) throw upload.error;
      const registration = await client.rpc("registrar_carnet", {
        p_id: id,
        p_patient_id: patientId,
        p_size: file.size,
        p_checksum: await sha256(file),
        p_snapshot: snapshot,
      });
      if (registration.error) throw registration.error;
      await cache.invalidateQueries({ queryKey: versionsKey });
      setFeedback({
        ok: true,
        text: `Carnet generado y guardado (versión ${registration.data}).`,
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
      .createSignedUrl(path, 60, { download: `carnet-v${number}.pdf` });
    if (error) {
      setFeedback({ ok: false, text: "No pudimos descargar el carnet." });
      return;
    }
    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.rel = "noopener";
    link.click();
  }

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <h2 className="text-h2 font-bold">Qué incluir</h2>
        <fieldset className="space-y-1">
          <legend className="font-bold">Consultas</legend>
          {finalized.map((row) => (
            <div
              key={row.consultation_id}
              className="flex flex-wrap items-center gap-3"
            >
              <label className="flex min-h-touch items-center gap-2">
                <input
                  type="checkbox"
                  checked={!skippedRows.has(row.consultation_id)}
                  onChange={() =>
                    toggle(skippedRows, setSkippedRows, row.consultation_id)
                  }
                />
                {formatDate(row.consultation_on)}
              </label>
              {!skippedRows.has(row.consultation_id) &&
                columnIds.includes("notas") && (
                  <div className="min-w-64 flex-1">
                    <Input
                      label="Nota breve"
                      maxLength={NOTE_LIMIT}
                      value={notes[row.consultation_id] ?? ""}
                      onChange={(event) =>
                        setNotes({
                          ...notes,
                          [row.consultation_id]: event.target.value,
                        })
                      }
                    />
                  </div>
                )}
            </div>
          ))}
        </fieldset>
        <fieldset className="flex flex-wrap gap-x-6">
          <legend className="font-bold">Columnas</legend>
          {carnetColumns.map((column) => (
            <label
              key={column.id}
              className="flex min-h-touch items-center gap-2"
            >
              <input
                type="checkbox"
                checked={!skippedColumns.has(column.id)}
                onChange={() =>
                  toggle(skippedColumns, setSkippedColumns, column.id)
                }
              />
              {column.title}
            </label>
          ))}
        </fieldset>
        <p className="text-small text-nf-gris-texto">
          El carnet no incluye antecedentes, medicación ni diagnóstico.
        </p>
      </Card>

      <section className="space-y-3" aria-labelledby="carnet-vista">
        <h2 id="carnet-vista" className="text-h2 font-bold">
          Vista previa
        </h2>
        <div className="overflow-x-auto">
          <div
            className="mx-auto min-h-[28rem] w-full max-w-3xl border border-nf-linea bg-nf-blanco p-6"
            aria-label="Vista previa del carnet en hoja A4"
          >
            <div className="bg-nf-verde-oscuro p-4 text-nf-crema">
              <span className="text-h1 font-bold">NutriFree</span>
            </div>
            <div className="mb-4 h-1 bg-nf-terracota" />
            <h3 className="text-h3 font-bold">Carnet de controles</h3>
            <p className="mb-4 text-small text-nf-gris-texto">
              {snapshot.patient_name}
            </p>
            {snapshot.rows.length ? (
              <table className="w-full border-collapse text-small">
                <caption className="sr-only">Carnet de controles</caption>
                <thead>
                  <tr className="border-b border-nf-verde-oscuro bg-nf-crema">
                    <th scope="col" className="p-2 text-left">
                      Fecha
                    </th>
                    {snapshot.columns.map((column) => (
                      <th
                        key={column.id}
                        scope="col"
                        className={`p-2 ${column.id === "notas" ? "text-left" : "text-right"}`}
                      >
                        {column.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {snapshot.rows.map((row) => (
                    <tr
                      key={row.consultation_id}
                      className="border-b border-nf-linea"
                    >
                      <td className="p-2">{row.date}</td>
                      {snapshot.columns.map((column) => (
                        <td
                          key={column.id}
                          className={`p-2 ${column.id === "notas" ? "text-left" : "text-right tabular-nums"}`}
                        >
                          {row.cells[column.id]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p>Elegí al menos una consulta.</p>
            )}
            {snapshot.method && (
              <p className="mt-4 text-small text-nf-gris-texto">
                {snapshot.method}
              </p>
            )}
          </div>
        </div>
        <Button
          disabled={busy || !snapshot.rows.length}
          onClick={() => void generate()}
        >
          {busy ? "Generando…" : "Generar PDF y guardar versión"}
        </Button>
        {feedback && (
          <p role={feedback.ok ? "status" : "alert"}>{feedback.text}</p>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="carnet-versiones">
        <h2 id="carnet-versiones" className="text-h2 font-bold">
          Versiones anteriores
        </h2>
        {versions.isError && (
          <p role="alert">No pudimos cargar las versiones.</p>
        )}
        {versions.data?.length === 0 && (
          <p>Todavía no generaste ningún carnet para este paciente.</p>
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
    </div>
  );
}

export function Carnet({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  return (
    <CarnetData
      client={client}
      organizationId={organizationId}
      patientId={patientId}
    />
  );
}
