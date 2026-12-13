import { Button, Card, EmptyState, Input, Select } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";
import { matchesTemplate, parseTags } from "../templates/templates-logic";

type Resource = Tables<"library_resources">;
const BUCKET = "org-resources";
const MAX_BYTES = 10 * 1024 * 1024;
const FILE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

export const categories = {
  clinica: "Clínica",
  deporte: "Deporte",
  antropometria: "Antropometría",
  celiaquia: "Celiaquía",
  diabetes: "Diabetes",
  lipidos: "Lípidos",
  cardiovascular: "Cardiovascular",
  suplementacion: "Suplementación",
  educacion: "Educación",
  recetas: "Recetas",
  guias: "Guías",
} as const;

export function Library({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const cache = useQueryClient();
  const queryKey = ["library", organizationId];
  const [filters, setFilters] = useState({ text: "", tag: "", category: "" });
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();

  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("library_resources")
        .select("*")
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .order("title")
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => cache.invalidateQueries({ queryKey });

  if (query.isPending) return <p role="status">Cargando biblioteca…</p>;
  if (!query.data)
    return (
      <Card>
        <p role="alert">No pudimos cargar la biblioteca.</p>
        <Button onClick={() => void query.refetch()}>Reintentar</Button>
      </Card>
    );
  const all = query.data;
  const tags = [...new Set(all.flatMap((row) => row.tags))].sort();
  const rows = all.filter(
    (row) =>
      (!filters.category || row.category === filters.category) &&
      matchesTemplate(
        {
          name: row.title,
          category: row.author,
          objective: row.description,
          tags: row.tags,
        },
        filters,
      ),
  );

  async function download(row: Resource) {
    if (!row.storage_path) return;
    const { data, error } = await client.storage
      .from(BUCKET)
      .createSignedUrl(row.storage_path, 60, {
        download: `${row.title}.${row.storage_path.split(".").at(-1)}`,
      });
    if (error) {
      setMessage({
        ok: false,
        text: "El enlace venció por seguridad. Volvé a abrir el documento.",
      });
      return;
    }
    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.rel = "noopener";
    link.click();
  }

  async function archive(row: Resource) {
    if (!window.confirm(`¿Archivar «${row.title}»? No se borra nada.`)) return;
    const { data, error } = await client
      .from("library_resources")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", row.id)
      .select("id");
    if (error || !data.length) {
      setMessage({ ok: false, text: "No pudimos archivar el recurso." });
      return;
    }
    await refresh();
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h2 font-bold">Biblioteca</h2>
          <Button onClick={() => setCreating(true)}>Subir recurso</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Buscar (título, autor o descripción)"
            value={filters.text}
            onChange={(event) =>
              setFilters({ ...filters, text: event.target.value })
            }
          />
          <Select
            label="Categoría"
            value={filters.category}
            onChange={(event) =>
              setFilters({ ...filters, category: event.target.value })
            }
          >
            <option value="">Todas</option>
            {Object.entries(categories).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            label="Etiqueta"
            value={filters.tag}
            onChange={(event) =>
              setFilters({ ...filters, tag: event.target.value })
            }
          >
            <option value="">Todas</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </Select>
        </div>
        {message && (
          <p role={message.ok ? "status" : "alert"}>{message.text}</p>
        )}
      </Card>

      {all.length === 0 && (
        <Card>
          <EmptyState title="La biblioteca está vacía. Guardá acá guías, papers y material educativo." />
        </Card>
      )}
      {all.length > 0 && rows.length === 0 && (
        <Card>
          <p>No encontramos recursos con esos filtros.</p>
        </Card>
      )}
      {rows.map((row) => (
        <Card key={row.id} className="space-y-2">
          <h3 className="font-bold wrap-anywhere">{row.title}</h3>
          <p className="text-small text-nf-gris-texto">
            {[
              categories[row.category as keyof typeof categories],
              row.author,
              row.year,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {row.description && <p>{row.description}</p>}
          {row.reference && (
            <p className="text-small">Referencia: {row.reference}</p>
          )}
          {row.license_notes && (
            <p className="text-small">Licencia: {row.license_notes}</p>
          )}
          {row.tags.length > 0 && (
            <p className="text-small">Etiquetas: {row.tags.join(", ")}</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {row.storage_path && (
              <Button
                variant="secondary"
                aria-label={`Descargar ${row.title}`}
                onClick={() => void download(row)}
              >
                Descargar
              </Button>
            )}
            {row.external_url && (
              <a
                href={row.external_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Abrir enlace externo
              </a>
            )}
            <Button
              variant="secondary"
              aria-label={`Archivar ${row.title}`}
              onClick={() => void archive(row)}
            >
              Archivar
            </Button>
          </div>
        </Card>
      ))}

      {creating && (
        <ResourceForm
          client={client}
          organizationId={organizationId}
          onClose={() => setCreating(false)}
          onSaved={async () => {
            setCreating(false);
            await refresh();
          }}
        />
      )}
    </div>
  );
}

function ResourceForm({
  client,
  organizationId,
  onClose,
  onSaved,
}: {
  client: AuthClient;
  organizationId: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  return (
    <ClinicalTextForm
      label="Guardar recurso"
      save={async (form) => {
        const title = optionalText(form, "title");
        if (!title) throw new FormValidationError("Ingresá el título.");
        const yearText = optionalText(form, "year");
        const year = yearText === null ? null : Number(yearText);
        if (
          year !== null &&
          (!Number.isInteger(year) || year < 1800 || year > 2100)
        )
          throw new FormValidationError(
            "Ingresá un año válido de cuatro cifras.",
          );
        const url = optionalText(form, "external_url");
        if (url && !/^https:\/\/\S+$/.test(url))
          throw new FormValidationError(
            "El enlace externo debe empezar con https://",
          );
        const reference = optionalText(form, "reference");
        const file = form.get("file");
        const upload = file instanceof File && file.size > 0 ? file : null;
        if (!upload && !url && !reference)
          throw new FormValidationError(
            "Cargá un archivo, un enlace o la referencia bibliográfica.",
          );
        let storagePath: string | null = null;
        if (upload) {
          if (!FILE_TYPES[upload.type] || upload.size > MAX_BYTES)
            throw new FormValidationError(
              "Este tipo de archivo no está permitido. Usá PDF, JPG o PNG de hasta 10 MB.",
            );
          if (form.get("no_patient_data") !== "on")
            throw new FormValidationError(
              "Confirmá que el archivo no contiene datos de pacientes.",
            );
          storagePath = `${organizationId}/library/${crypto.randomUUID()}.${FILE_TYPES[upload.type]}`;
          const stored = await client.storage
            .from(BUCKET)
            .upload(storagePath, upload, {
              contentType: upload.type,
              upsert: false,
            });
          if (stored.error) throw stored.error;
        }
        const { error } = await client.from("library_resources").insert({
          organization_id: organizationId,
          title,
          author: optionalText(form, "author"),
          year,
          category: String(form.get("category")),
          tags: parseTags(String(form.get("tags") ?? "")),
          description: optionalText(form, "description"),
          reference,
          storage_path: storagePath,
          external_url: url,
          license_notes: optionalText(form, "license_notes"),
          no_patient_data_confirmed: storagePath !== null,
        });
        if (error) throw error;
        await onSaved();
      }}
    >
      <h3 className="text-h3 font-bold">Subir recurso</h3>
      <div className="grid gap-3 md:grid-cols-3">
        <Input label="Título" name="title" required />
        <Input label="Autor" name="author" />
        <Input label="Año" name="year" inputMode="numeric" />
        <Select label="Categoría" name="category" defaultValue="clinica">
          {Object.entries(categories).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Input label="Etiquetas (separadas por coma)" name="tags" />
        <Input
          label="Enlace externo (https://)"
          name="external_url"
          inputMode="url"
        />
      </div>
      <ClinicalText name="description" label="Descripción" />
      <ClinicalText name="reference" label="Referencia bibliográfica" />
      <Input label="Licencia o condiciones de uso" name="license_notes" />
      <div>
        <label className="block" htmlFor="library-file">
          Archivo (PDF, JPG o PNG, hasta 10 MB)
        </label>
        <input
          id="library-file"
          name="file"
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          className="nf-field"
        />
      </div>
      <label className="flex min-h-touch items-center gap-2">
        <input type="checkbox" name="no_patient_data" />
        Confirmo que este archivo no contiene datos de pacientes o que fueron
        eliminados y tengo autorización.
      </label>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </ClinicalTextForm>
  );
}
