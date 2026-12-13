import { Button, Card, Dialog, EmptyState, Input, Select } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import type { AuthClient } from "../auth/client";
import { localNumeric, readNumeric } from "../patients/clinical-number";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";
import { matchesTemplate, parseTags } from "./templates-logic";

type Template = Tables<"meal_templates">;
const BUCKET = "org-resources";
const MAX_BYTES = 10 * 1024 * 1024;
const FILE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

function todayInBuenosAires() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

export function Templates({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const cache = useQueryClient();
  const queryKey = ["meal-templates", organizationId];
  const [filters, setFilters] = useState({ text: "", tag: "" });
  const [editing, setEditing] = useState<Template | "nuevo" | null>(null);
  const [usingFor, setUsingFor] = useState<Template | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();

  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("meal_templates")
        .select("*")
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .order("name")
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => cache.invalidateQueries({ queryKey });

  if (query.isPending) return <p role="status">Cargando planes base…</p>;
  if (!query.data)
    return (
      <Card>
        <p role="alert">No pudimos cargar los planes base.</p>
        <Button onClick={() => void query.refetch()}>Reintentar</Button>
      </Card>
    );
  const all = query.data;
  const tags = [...new Set(all.flatMap((row) => row.tags))].sort();
  const rows = all.filter((row) => matchesTemplate(row, filters));

  async function openFile(row: Template) {
    if (!row.storage_path) return;
    const { data, error } = await client.storage
      .from(BUCKET)
      .createSignedUrl(row.storage_path, 60);
    if (error) {
      setMessage({
        ok: false,
        text: "El enlace venció por seguridad. Volvé a abrir el documento.",
      });
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener");
  }

  async function newVersion(row: Template) {
    const { error } = await client.from("meal_templates").insert({
      organization_id: organizationId,
      parent_template_id: row.id,
      name: row.name,
      objective: row.objective,
      energy_kcal_day: row.energy_kcal_day,
      category: row.category,
      preferences: row.preferences,
      restrictions: row.restrictions,
      tags: row.tags,
      storage_path: null,
    });
    if (error) {
      setMessage({ ok: false, text: "No pudimos crear la versión." });
      return;
    }
    setMessage({
      ok: true,
      text: "Creamos una versión nueva. Editala y archivá la anterior si ya no la usás.",
    });
    await refresh();
  }

  async function archive(row: Template) {
    if (
      !window.confirm(
        `¿Archivar «${row.name}»? Los planes de pacientes que partieron de él no cambian.`,
      )
    )
      return;
    const { data, error } = await client
      .from("meal_templates")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", row.id)
      .select("id");
    if (error || !data.length) {
      setMessage({ ok: false, text: "No pudimos archivar el plan base." });
      return;
    }
    await refresh();
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h2 font-bold">Planes base</h2>
          <Button onClick={() => setEditing("nuevo")}>Nuevo plan base</Button>
        </div>
        <p className="text-small text-nf-gris-texto">
          Son puntos de partida: nunca se asignan según el IMC. Se personalizan
          para cada paciente.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Buscar"
            value={filters.text}
            onChange={(event) =>
              setFilters({ ...filters, text: event.target.value })
            }
          />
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
          <EmptyState title="Todavía no guardaste planes base. Sirven como punto de partida para personalizar." />
        </Card>
      )}
      {all.length > 0 && rows.length === 0 && (
        <Card>
          <p>No encontramos planes base con esos filtros.</p>
        </Card>
      )}
      {rows.map((row) => (
        <Card key={row.id} className="space-y-2">
          <h3 className="font-bold wrap-anywhere">
            {row.name}{" "}
            <span className="text-small text-nf-gris-texto">
              (versión {row.version_number})
            </span>
          </h3>
          <p className="text-small text-nf-gris-texto">
            {[
              row.category,
              row.energy_kcal_day !== null
                ? `${localNumeric(row.energy_kcal_day)} kcal/día`
                : null,
              row.objective,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {row.tags.length > 0 && (
            <p className="text-small">Etiquetas: {row.tags.join(", ")}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              aria-label={`Editar ${row.name}`}
              onClick={() => setEditing(row)}
            >
              Editar
            </Button>
            <Button
              variant="secondary"
              aria-label={`Usar ${row.name} en un paciente`}
              onClick={() => setUsingFor(row)}
            >
              Duplicar como borrador para un paciente
            </Button>
            <Button
              variant="secondary"
              aria-label={`Nueva versión de ${row.name}`}
              onClick={() => void newVersion(row)}
            >
              Nueva versión
            </Button>
            {row.storage_path && (
              <Button
                variant="secondary"
                aria-label={`Ver el archivo de ${row.name}`}
                onClick={() => void openFile(row)}
              >
                Ver archivo
              </Button>
            )}
            <Button
              variant="secondary"
              aria-label={`Archivar ${row.name}`}
              onClick={() => void archive(row)}
            >
              Archivar
            </Button>
          </div>
        </Card>
      ))}

      {editing && (
        <TemplateForm
          key={editing === "nuevo" ? "nuevo" : editing.id}
          client={client}
          organizationId={organizationId}
          row={editing === "nuevo" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await refresh();
          }}
        />
      )}
      {usingFor && (
        <UseForPatient
          client={client}
          organizationId={organizationId}
          row={usingFor}
          onClose={() => setUsingFor(null)}
        />
      )}
    </div>
  );
}

function TemplateForm({
  client,
  organizationId,
  row,
  onClose,
  onSaved,
}: {
  client: AuthClient;
  organizationId: string;
  row: Template | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  return (
    <ClinicalTextForm
      label={row ? "Guardar cambios" : "Guardar plan base"}
      save={async (form) => {
        const name = optionalText(form, "name");
        if (!name)
          throw new FormValidationError("Ingresá el nombre del plan base.");
        const energy = readNumeric(form, "energy_kcal_day", "VCT", {
          allowZero: true,
        });
        const file = form.get("file");
        const upload = file instanceof File && file.size > 0 ? file : null;
        if (upload && (!FILE_TYPES[upload.type] || upload.size > MAX_BYTES))
          throw new FormValidationError(
            "Este tipo de archivo no está permitido. Usá PDF, JPG o PNG de hasta 10 MB.",
          );
        let storagePath = row?.storage_path ?? null;
        if (upload) {
          storagePath = `${organizationId}/meal_templates/${crypto.randomUUID()}.${FILE_TYPES[upload.type]}`;
          const stored = await client.storage
            .from(BUCKET)
            .upload(storagePath, upload, {
              contentType: upload.type,
              upsert: false,
            });
          if (stored.error) throw stored.error;
        }
        const content = {
          name,
          objective: optionalText(form, "objective"),
          energy_kcal_day: energy === null ? null : Number(energy),
          category: optionalText(form, "category"),
          preferences: optionalText(form, "preferences"),
          restrictions: optionalText(form, "restrictions"),
          tags: parseTags(String(form.get("tags") ?? "")),
          storage_path: storagePath,
        };
        const result = row
          ? await client.from("meal_templates").update(content).eq("id", row.id)
          : await client
              .from("meal_templates")
              .insert({ ...content, organization_id: organizationId });
        if (result.error) throw result.error;
        await onSaved();
      }}
    >
      <h3 className="text-h3 font-bold">
        {row ? "Editar plan base" : "Nuevo plan base"}
      </h3>
      <div className="grid gap-3 md:grid-cols-3">
        <Input
          label="Nombre"
          name="name"
          defaultValue={row?.name ?? ""}
          required
        />
        <Input
          label="Categoría"
          name="category"
          defaultValue={row?.category ?? ""}
        />
        <Input
          label="VCT (kcal/día, opcional)"
          name="energy_kcal_day"
          inputMode="decimal"
          defaultValue={localNumeric(row?.energy_kcal_day)}
        />
      </div>
      <Input
        label="Objetivo"
        name="objective"
        defaultValue={row?.objective ?? ""}
      />
      <ClinicalText
        name="preferences"
        label="Preferencias"
        value={row?.preferences}
      />
      <ClinicalText
        name="restrictions"
        label="Restricciones"
        value={row?.restrictions}
      />
      <Input
        label="Etiquetas (separadas por coma)"
        name="tags"
        defaultValue={row?.tags.join(", ") ?? ""}
      />
      <div>
        <label className="block" htmlFor="template-file">
          Documento (PDF, JPG o PNG, hasta 10 MB)
        </label>
        <input
          id="template-file"
          name="file"
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          className="nf-field"
        />
        {row?.storage_path && (
          <p className="text-small text-nf-gris-texto">
            Ya tiene un archivo; si subís otro, lo reemplaza.
          </p>
        )}
      </div>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </ClinicalTextForm>
  );
}

function UseForPatient({
  client,
  organizationId,
  row,
  onClose,
}: {
  client: AuthClient;
  organizationId: string;
  row: Template;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string>();
  const matches = useQuery({
    queryKey: ["template-patients", organizationId, search],
    enabled: search.trim().length >= 2,
    queryFn: async ({ signal }) => {
      const term = search.trim().replace(/[%,()]/g, " ");
      const { data, error: failure } = await client
        .from("patients")
        .select("id, first_name, last_name")
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%`)
        .limit(8)
        .abortSignal(signal);
      if (failure) throw failure;
      return data;
    },
  });

  async function create(patientId: string) {
    setError(undefined);
    const planId = crypto.randomUUID();
    const identity = { organization_id: organizationId, patient_id: patientId };
    const plan = await client
      .from("nutrition_plans")
      .insert({ id: planId, ...identity, title: row.name });
    const version = plan.error
      ? plan
      : await client.from("nutrition_plan_versions").insert({
          ...identity,
          plan_id: planId,
          plan_date: todayInBuenosAires(),
          objective: row.objective,
          energy_kcal_day: row.energy_kcal_day,
          meal_template_id: row.id,
        });
    if (version.error) {
      setError(
        "No pudimos crear el borrador. Revisá que tengas asignado al paciente.",
      );
      return;
    }
    void navigate(`/pacientes/${patientId}/planes`);
  }

  return (
    <Dialog
      title={`Usar «${row.name}» en un paciente`}
      description="Se crea un borrador editable en los planes del paciente. El plan base no cambia."
      open
      onClose={onClose}
    >
      <div className="space-y-3">
        <Input
          label="Paciente (nombre o apellido)"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <ul className="space-y-1">
          {matches.data?.map((patient) => (
            <li key={patient.id}>
              <Button
                variant="secondary"
                onClick={() => void create(patient.id)}
              >
                {patient.first_name} {patient.last_name}
              </Button>
            </li>
          ))}
        </ul>
        {error && <p role="alert">{error}</p>}
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </Dialog>
  );
}
