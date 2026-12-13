import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  Select,
  formatDate,
  formatDateTime,
} from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { birthDateToIso } from "@nutrifree/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";

type Document = Tables<"documents">;

const BUCKET = "patient-files";
const MAX_BYTES = 10 * 1024 * 1024;
const MIME = ["application/pdf", "image/jpeg", "image/png"];

export const uploadTypes = [
  ["adjunto_consulta", "Adjunto de consulta"],
  ["estudio", "Estudio de laboratorio"],
  ["derivacion", "Derivación"],
  ["plan", "Plan alimentario"],
  ["intercambios", "Intercambios"],
  ["menu", "Menú"],
  ["otro", "Otro"],
] as const;

const typeLabels: Record<string, string> = {
  ...Object.fromEntries(uploadTypes),
  carnet: "Carnet",
  informe_evolucion: "Informe de evolución",
  informe_antropometria: "Informe de antropometría",
  comparativa_estudios: "Comparativa de estudios",
};

/** Los tipos generados no distinguen los parámetros de la RPC que aceptan null. */
function nullable(value: string | null | undefined) {
  return (value ?? null) as string;
}

function todayInBuenosAires() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

/** Versiones de un documento, de la más nueva a la más antigua. */
export function versionChain(head: Document, all: readonly Document[]) {
  const byId = new Map(all.map((entry) => [entry.id, entry]));
  const chain: Document[] = [];
  for (
    let current: Document | undefined = head;
    current && chain.length < 100;
    current = current.previous_version_id
      ? byId.get(current.previous_version_id)
      : undefined
  )
    chain.push(current);
  return chain;
}

/** Documentos vigentes: los que ninguna versión posterior reemplazó. */
export function currentDocuments(all: readonly Document[]) {
  const replaced = new Set(
    all.flatMap((entry) =>
      entry.previous_version_id ? [entry.previous_version_id] : [],
    ),
  );
  return all.filter((entry) => !replaced.has(entry.id));
}

export function Documents({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const cache = useQueryClient();
  const queryKey = ["documents", organizationId, patientId];
  const [typeFilter, setTypeFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [newVersionOf, setNewVersionOf] = useState<Document | null>(null);
  const [preview, setPreview] = useState<{
    title: string;
    url: string;
    mime: string;
  } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [message, setMessage] = useState<string>();

  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const scope = { organization_id: organizationId, patient_id: patientId };
      const [documents, consultations, studies] = await Promise.all([
        client
          .from("documents")
          .select("*")
          .match(scope)
          .not("confirmed_at", "is", null)
          .is("archived_at", null)
          .order("document_date", { ascending: false })
          .abortSignal(signal),
        client
          .from("consultations")
          .select("id, consultation_at")
          .match(scope)
          .is("archived_at", null)
          .order("consultation_at", { ascending: false })
          .abortSignal(signal),
        client
          .from("laboratory_studies")
          .select("id, extracted_on, laboratory_name")
          .match(scope)
          .is("archived_at", null)
          .order("extracted_on", { ascending: false })
          .abortSignal(signal),
      ]);
      if (documents.error || consultations.error || studies.error)
        throw documents.error ?? consultations.error ?? studies.error;
      return {
        documents: documents.data,
        consultations: consultations.data,
        studies: studies.data,
      };
    },
  });

  if (query.isPending) return <p role="status">Cargando documentos…</p>;
  if (!query.data)
    return (
      <Card>
        <EmptyState title="No pudimos cargar los documentos" />
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Reintentar
        </Button>
      </Card>
    );
  const { documents, consultations, studies } = query.data;

  const fromIso = from ? birthDateToIso(from) : null;
  const toIso = to ? birthDateToIso(to) : null;
  const visible = currentDocuments(documents).filter(
    (entry) =>
      (!typeFilter || entry.document_type === typeFilter) &&
      (!fromIso || entry.document_date >= fromIso) &&
      (!toIso || entry.document_date <= toIso),
  );

  async function signedUrl(path: string, download?: string) {
    setMessage(undefined);
    const { data, error } = await client.storage
      .from(BUCKET)
      .createSignedUrl(path, 60, download ? { download } : undefined);
    if (error) {
      setMessage("El enlace venció por seguridad. Volvé a abrir el documento.");
      return null;
    }
    return data.signedUrl;
  }

  async function archive(entry: Document) {
    if (
      !window.confirm(
        `¿Archivar «${entry.title}» con todas sus versiones? Deja de verse en la lista.`,
      )
    )
      return;
    const ids = versionChain(entry, documents).map((version) => version.id);
    const { data, error } = await client
      .from("documents")
      .update({ archived_at: new Date().toISOString() })
      .in("id", ids)
      .select("id");
    if (error) {
      setMessage("No pudimos archivar el documento.");
      return;
    }
    if (data.length < ids.length)
      setMessage("Algunas versiones están entregadas y no se pueden archivar.");
    await cache.invalidateQueries({ queryKey });
  }

  const extension = (path: string) => path.split(".").at(-1) ?? "pdf";

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h3 className="text-h3 font-bold">Documentos del paciente</h3>
        <div className="flex flex-wrap items-end gap-3">
          <Select
            label="Tipo"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="">Todos</option>
            {Object.entries(typeLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
          <Input
            label="Desde"
            hint="DD/MM/AAAA"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
          <Input
            label="Hasta"
            hint="DD/MM/AAAA"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
        {documents.length === 0 ? (
          <p>
            No hay documentos. Podés subir estudios, derivaciones u otros
            archivos del paciente.
          </p>
        ) : visible.length === 0 ? (
          <p>Ningún documento coincide con los filtros.</p>
        ) : (
          <ul className="space-y-3">
            {visible.map((entry) => {
              const chain = versionChain(entry, documents);
              return (
                <li
                  key={entry.id}
                  className="space-y-2 border-b border-nf-linea pb-3"
                >
                  <div>
                    <strong className="wrap-anywhere">{entry.title}</strong>
                    <p className="text-small text-nf-gris-texto">
                      {typeLabels[entry.document_type]} ·{" "}
                      {formatDate(entry.document_date)} · versión{" "}
                      {entry.version_number}
                      {entry.observations ? ` · ${entry.observations}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      aria-label={`Vista previa de ${entry.title}`}
                      onClick={async () => {
                        const url = await signedUrl(entry.storage_path);
                        if (url)
                          setPreview({
                            title: entry.title,
                            url,
                            mime: entry.mime_type,
                          });
                      }}
                    >
                      Vista previa
                    </Button>
                    <Button
                      variant="secondary"
                      aria-label={`Descargar ${entry.title}`}
                      onClick={async () => {
                        const url = await signedUrl(
                          entry.storage_path,
                          `${entry.title}.${extension(entry.storage_path)}`,
                        );
                        if (!url) return;
                        const link = document.createElement("a");
                        link.href = url;
                        link.rel = "noopener";
                        link.click();
                      }}
                    >
                      Descargar
                    </Button>
                    <Button
                      variant="secondary"
                      aria-label={`Subir nueva versión de ${entry.title}`}
                      onClick={() => setNewVersionOf(entry)}
                    >
                      Subir nueva versión
                    </Button>
                    {chain.length > 1 && (
                      <Button
                        variant="secondary"
                        aria-expanded={expanded === entry.id}
                        onClick={() =>
                          setExpanded(expanded === entry.id ? null : entry.id)
                        }
                      >
                        Historial ({chain.length})
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      aria-label={`Archivar ${entry.title}`}
                      onClick={() => void archive(entry)}
                    >
                      Archivar
                    </Button>
                  </div>
                  {expanded === entry.id && (
                    <ul className="space-y-1 pl-4">
                      {chain.map((version) => (
                        <li
                          key={version.id}
                          className="flex flex-wrap items-center gap-2 text-small"
                        >
                          <span>
                            Versión {version.version_number} ·{" "}
                            {formatDateTime(version.created_at)} ·{" "}
                            {version.title}
                          </span>
                          <Button
                            variant="secondary"
                            aria-label={`Descargar la versión ${version.version_number} de ${entry.title}`}
                            onClick={async () => {
                              const url = await signedUrl(
                                version.storage_path,
                                `${version.title}-v${version.version_number}.${extension(version.storage_path)}`,
                              );
                              if (!url) return;
                              const link = document.createElement("a");
                              link.href = url;
                              link.rel = "noopener";
                              link.click();
                            }}
                          >
                            Descargar
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {message && <p role="alert">{message}</p>}
      </Card>

      <UploadForm
        key={newVersionOf?.id ?? "nuevo"}
        client={client}
        patientId={patientId}
        consultations={consultations}
        studies={studies}
        newVersionOf={newVersionOf}
        onCancelVersion={() => setNewVersionOf(null)}
        onSaved={async () => {
          setNewVersionOf(null);
          await cache.invalidateQueries({ queryKey });
        }}
      />

      <Dialog
        title={preview?.title ?? "Vista previa"}
        open={preview !== null}
        onClose={() => setPreview(null)}
        fullscreen
      >
        {preview &&
          (preview.mime === "application/pdf" ? (
            <iframe
              title={`Vista previa de ${preview.title}`}
              src={preview.url}
              className="h-[70vh] w-full"
            />
          ) : (
            <img
              src={preview.url}
              alt={`Vista previa de ${preview.title}`}
              className="max-h-[70vh] w-full object-contain"
            />
          ))}
        <Button variant="secondary" onClick={() => setPreview(null)}>
          Cerrar
        </Button>
      </Dialog>
    </div>
  );
}

function UploadForm({
  client,
  patientId,
  consultations,
  studies,
  newVersionOf,
  onCancelVersion,
  onSaved,
}: {
  client: AuthClient;
  patientId: string;
  consultations: Pick<Tables<"consultations">, "id" | "consultation_at">[];
  studies: Pick<
    Tables<"laboratory_studies">,
    "id" | "extracted_on" | "laboratory_name"
  >[];
  newVersionOf: Document | null;
  onCancelVersion: () => void;
  onSaved: () => Promise<void>;
}) {
  const [type, setType] = useState(newVersionOf?.document_type ?? "otro");
  const locked = newVersionOf !== null;

  return (
    <ClinicalTextForm
      label={locked ? "Subir nueva versión" : "Subir documento"}
      resetOnSave
      save={async (form) => {
        const file = form.get("file");
        if (!(file instanceof File) || file.size === 0)
          throw new FormValidationError("Elegí el archivo del documento.");
        if (!MIME.includes(file.type))
          throw new FormValidationError(
            "Este tipo de archivo no está permitido. Usá PDF, JPG o PNG.",
          );
        if (file.size > MAX_BYTES)
          throw new FormValidationError(
            "El archivo supera los 10 MB. Elegí uno más liviano.",
          );
        const title = optionalText(form, "title");
        const date = birthDateToIso(optionalText(form, "document_date") ?? "");
        if (!title || !date)
          throw new FormValidationError(
            "Completá el título y la fecha en formato DD/MM/AAAA.",
          );
        const consultationId =
          type === "adjunto_consulta" || optionalText(form, "consultation_id")
            ? optionalText(form, "consultation_id")
            : null;
        const studyId =
          type === "estudio" ? optionalText(form, "study_id") : null;
        if (type === "adjunto_consulta" && !consultationId)
          throw new FormValidationError("Elegí la consulta del adjunto.");
        if (type === "estudio" && !studyId)
          throw new FormValidationError("Elegí el estudio del documento.");

        const id = crypto.randomUUID();
        const registered = await client.rpc("registrar_version_documento", {
          p_id: id,
          p_patient_id: patientId,
          p_document_type: type,
          p_title: title,
          p_document_date: date,
          p_consultation_id: nullable(
            type === "estudio" ? null : consultationId,
          ),
          p_study_id: nullable(studyId),
          p_observations: nullable(optionalText(form, "observations")),
          p_size: file.size,
          p_mime: file.type,
          p_previous_version_id: nullable(newVersionOf?.id),
        });
        if (registered.error) throw registered.error;
        const upload = await client.storage
          .from(BUCKET)
          .upload(registered.data, file, {
            contentType: file.type,
            upsert: false,
          });
        if (upload.error) throw upload.error;
        const confirmed = await client.rpc("confirmar_adjunto_consulta", {
          p_document_id: id,
        });
        if (confirmed.error) throw confirmed.error;
        await onSaved();
      }}
    >
      <h3 className="text-h3 font-bold">
        {locked
          ? `Nueva versión de «${newVersionOf.title}»`
          : "Subir documento"}
      </h3>
      <div className="grid gap-3 md:grid-cols-3">
        <div>
          <label className="block" htmlFor="document-file">
            Archivo (PDF, JPG o PNG, hasta 10 MB)
          </label>
          <input
            id="document-file"
            name="file"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="nf-field"
          />
        </div>
        <Select
          label="Tipo"
          value={type}
          disabled={locked}
          onChange={(event) => setType(event.target.value)}
        >
          {uploadTypes.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
        <Input
          label="Título"
          name="title"
          defaultValue={newVersionOf?.title ?? ""}
          required
        />
        <Input
          label="Fecha del documento"
          name="document_date"
          hint="DD/MM/AAAA"
          defaultValue={formatDate(todayInBuenosAires())}
          required
        />
        {(type === "adjunto_consulta" || type === "derivacion") && (
          <Select
            label="Consulta"
            name="consultation_id"
            defaultValue={newVersionOf?.consultation_id ?? ""}
            required={type === "adjunto_consulta"}
          >
            <option value="">
              {type === "adjunto_consulta"
                ? "Elegí la consulta"
                : "Sin consulta"}
            </option>
            {consultations.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {formatDate(entry.consultation_at)}
              </option>
            ))}
          </Select>
        )}
        {type === "estudio" && (
          <Select
            label="Estudio"
            name="study_id"
            defaultValue={newVersionOf?.laboratory_study_id ?? ""}
            required
          >
            <option value="">Elegí el estudio</option>
            {studies.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {formatDate(entry.extracted_on)}
                {entry.laboratory_name ? ` · ${entry.laboratory_name}` : ""}
              </option>
            ))}
          </Select>
        )}
      </div>
      <ClinicalText name="observations" label="Observaciones" />
      {locked && (
        <Button variant="secondary" onClick={onCancelVersion}>
          Cancelar nueva versión
        </Button>
      )}
    </ClinicalTextForm>
  );
}
