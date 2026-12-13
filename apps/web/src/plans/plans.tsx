import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  Select,
  formatDate,
} from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { birthDateToIso } from "@nutrifree/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import { localNumeric, readNumeric } from "../patients/clinical-number";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";
import {
  DELIVERY_WARNING,
  actionsFor,
  isLocked,
  statusLabels,
} from "./plans-logic";
import type { PlanAction } from "./plans-logic";

type Version = Tables<"nutrition_plan_versions">;
type Plan = Tables<"nutrition_plans">;
type PatientDocument = Tables<"documents">;

const BUCKET = "patient-files";
const MAX_BYTES = 10 * 1024 * 1024;

function todayInBuenosAires() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

/** Los tipos generados no distinguen los parámetros de la RPC que aceptan null. */
function nullable(value: string | null | undefined) {
  return (value ?? null) as string;
}

const actionLabels: Record<PlanAction, string> = {
  editar: "Editar",
  enviar_revision: "Enviar a revisión",
  volver_borrador: "Volver a borrador",
  aprobar: "Aprobar",
  entregar: "Marcar entregado",
  archivar: "Archivar",
  duplicar: "Duplicar como nuevo borrador",
};

type Editing = { kind: "nuevo" } | { kind: "version"; version: Version } | null;

export function Plans({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const cache = useQueryClient();
  const queryKey = ["plans", organizationId, patientId];
  const [editing, setEditing] = useState<Editing>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [preview, setPreview] = useState<{
    title: string;
    url: string;
    mime: string;
  } | null>(null);

  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const scope = { organization_id: organizationId, patient_id: patientId };
      const [plans, versions, documents, consultations] = await Promise.all([
        client
          .from("nutrition_plans")
          .select("*")
          .match(scope)
          .is("archived_at", null)
          .order("created_at", { ascending: false })
          .abortSignal(signal),
        client
          .from("nutrition_plan_versions")
          .select("*")
          .match(scope)
          .is("archived_at", null)
          .order("version_number", { ascending: false })
          .abortSignal(signal),
        client
          .from("documents")
          .select("*")
          .match(scope)
          .in("document_type", ["plan", "intercambios"])
          .not("confirmed_at", "is", null)
          .is("archived_at", null)
          .abortSignal(signal),
        client
          .from("consultations")
          .select(
            "id, consultation_at, energy_kcal_day, protein_g_day, carbs_g_day, fat_g_day",
          )
          .match(scope)
          .is("archived_at", null)
          .order("consultation_at", { ascending: false })
          .abortSignal(signal),
      ]);
      if (
        plans.error ||
        versions.error ||
        documents.error ||
        consultations.error
      )
        throw (
          plans.error ??
          versions.error ??
          documents.error ??
          consultations.error
        );
      return {
        plans: plans.data,
        versions: versions.data,
        documents: documents.data,
        consultations: consultations.data,
      };
    },
  });

  if (query.isPending) return <p role="status">Cargando planes…</p>;
  if (!query.data)
    return (
      <Card>
        <EmptyState title="No pudimos cargar los planes" />
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Reintentar
        </Button>
      </Card>
    );
  const { plans, versions, documents, consultations } = query.data;
  const refresh = () => cache.invalidateQueries({ queryKey });

  async function openFile(
    entry: PatientDocument,
    mode: "preview" | "download",
  ) {
    setMessage(undefined);
    const { data, error } = await client.storage.from(BUCKET).createSignedUrl(
      entry.storage_path,
      60,
      mode === "download"
        ? {
            download: `${entry.title}.${entry.storage_path.split(".").at(-1)}`,
          }
        : undefined,
    );
    if (error) {
      setMessage({
        ok: false,
        text: "El enlace venció por seguridad. Volvé a abrir el documento.",
      });
      return;
    }
    if (mode === "preview")
      setPreview({
        title: entry.title,
        url: data.signedUrl,
        mime: entry.mime_type,
      });
    else {
      const link = document.createElement("a");
      link.href = data.signedUrl;
      link.rel = "noopener";
      link.click();
    }
  }

  async function run(action: PlanAction, version: Version) {
    setMessage(undefined);
    if (action === "editar") return setEditing({ kind: "version", version });
    try {
      if (action === "duplicar") {
        const { error } = await client.from("nutrition_plan_versions").insert({
          organization_id: organizationId,
          patient_id: patientId,
          plan_id: version.plan_id,
          plan_date: todayInBuenosAires(),
          objective: version.objective,
          energy_kcal_day: version.energy_kcal_day,
          protein_g_day: version.protein_g_day,
          carbs_g_day: version.carbs_g_day,
          fat_g_day: version.fat_g_day,
          exchanges_distribution: version.exchanges_distribution,
          exchanges_document_id: version.exchanges_document_id,
          indications: version.indications,
          food_guide: version.food_guide,
          complementary_menu: version.complementary_menu,
        });
        if (error) throw error;
        setMessage({
          ok: true,
          text: "Creamos un borrador nuevo. Adjuntá el PDF antes de entregarlo.",
        });
      } else if (action === "entregar") {
        if (!version.external_pdf_document_id) {
          setMessage({
            ok: false,
            text: "Adjuntá el PDF del plan antes de marcarlo como entregado.",
          });
          return;
        }
        if (!window.confirm(DELIVERY_WARNING)) return;
        const { error } = await client.rpc("marcar_plan_entregado", {
          p_version_id: version.id,
          p_document_id: version.external_pdf_document_id,
        });
        if (error) throw error;
        setMessage({ ok: true, text: "Plan marcado como entregado." });
      } else {
        if (
          action === "archivar" &&
          !window.confirm("¿Archivar esta versión? No se puede deshacer.")
        )
          return;
        const status = {
          enviar_revision: "pendiente_revision",
          volver_borrador: "borrador",
          aprobar: "aprobado",
          archivar: "archivado",
        }[action];
        const { error } = await client.rpc("cambiar_estado_plan", {
          p_version_id: version.id,
          p_status: status,
        });
        if (error) throw error;
      }
      await refresh();
    } catch {
      setMessage({
        ok: false,
        text: "No pudimos completar la acción. Actualizá la pantalla y probá de nuevo.",
      });
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-h3 font-bold">Planes alimentarios</h3>
          <Button onClick={() => setEditing({ kind: "nuevo" })}>
            Nuevo plan
          </Button>
        </div>
        {plans.length === 0 && (
          <p>
            Este paciente todavía no tiene planes. Creá uno y adjuntá el PDF que
            armaste en tu Excel.
          </p>
        )}
        {message && (
          <p role={message.ok ? "status" : "alert"}>{message.text}</p>
        )}
        {plans.map((plan) => (
          <PlanHistory
            key={plan.id}
            plan={plan}
            versions={versions.filter((entry) => entry.plan_id === plan.id)}
            documents={documents}
            onAction={(action, version) => void run(action, version)}
            onOpen={(entry, mode) => void openFile(entry, mode)}
          />
        ))}
      </Card>

      {editing && (
        <PlanForm
          key={editing.kind === "version" ? editing.version.id : "nuevo"}
          client={client}
          organizationId={organizationId}
          patientId={patientId}
          editing={editing.kind === "version" ? editing.version : null}
          documents={documents}
          consultations={consultations}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await refresh();
          }}
        />
      )}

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

function PlanHistory({
  plan,
  versions,
  documents,
  onAction,
  onOpen,
}: {
  plan: Plan;
  versions: Version[];
  documents: PatientDocument[];
  onAction: (action: PlanAction, version: Version) => void;
  onOpen: (entry: PatientDocument, mode: "preview" | "download") => void;
}) {
  return (
    <section
      aria-label={`Plan ${plan.title}`}
      className="space-y-2 border-t border-nf-linea pt-3"
    >
      <h4 className="font-bold wrap-anywhere">{plan.title}</h4>
      <ul className="space-y-3">
        {versions.map((version) => {
          const pdf = documents.find(
            (entry) =>
              entry.id ===
              (version.delivered_document_id ??
                version.external_pdf_document_id),
          );
          return (
            <li key={version.id} className="space-y-2">
              <p>
                <strong>Versión {version.version_number}</strong>{" "}
                <span className="rounded-control bg-nf-sistema px-2 py-1">
                  {statusLabels[version.status]}
                </span>{" "}
                · {formatDate(version.plan_date)}
                {version.objective ? ` · ${version.objective}` : ""}
              </p>
              {version.status === "entregado" && version.delivered_at && (
                <p className="text-small text-nf-gris-texto">
                  Entregado el {formatDate(version.delivered_at)}. Duplicalo
                  para hacer cambios.
                </p>
              )}
              {isLocked(version.status) && version.status !== "entregado" && (
                <p className="text-small text-nf-gris-texto">
                  Esta versión ya no se puede editar.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {pdf && (
                  <>
                    <Button
                      variant="secondary"
                      aria-label={`Vista previa del PDF de la versión ${version.version_number}`}
                      onClick={() => onOpen(pdf, "preview")}
                    >
                      Vista previa
                    </Button>
                    <Button
                      variant="secondary"
                      aria-label={`Descargar el PDF de la versión ${version.version_number}`}
                      onClick={() => onOpen(pdf, "download")}
                    >
                      Descargar
                    </Button>
                  </>
                )}
                {actionsFor(version.status).map((action) => (
                  <Button
                    key={action}
                    variant="secondary"
                    aria-label={`${actionLabels[action]} la versión ${version.version_number}`}
                    onClick={() => onAction(action, version)}
                  >
                    {actionLabels[action]}
                  </Button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PlanForm({
  client,
  organizationId,
  patientId,
  editing,
  documents,
  consultations,
  onClose,
  onSaved,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string;
  editing: Version | null;
  documents: PatientDocument[];
  consultations: Pick<
    Tables<"consultations">,
    | "id"
    | "consultation_at"
    | "energy_kcal_day"
    | "protein_g_day"
    | "carbs_g_day"
    | "fat_g_day"
  >[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const suggestion = consultations.find(
    (entry) => entry.energy_kcal_day !== null,
  );
  // La sugerencia solo precarga un plan nuevo; es editable y no se guarda sola.
  const base = editing ?? {
    energy_kcal_day: suggestion?.energy_kcal_day,
    protein_g_day: suggestion?.protein_g_day,
    carbs_g_day: suggestion?.carbs_g_day,
    fat_g_day: suggestion?.fat_g_day,
  };
  const exchangeFiles = documents.filter(
    (entry) => entry.document_type === "intercambios",
  );
  const planFiles = documents.filter(
    (entry) => entry.document_type === "plan" && !entry.delivered_at,
  );

  return (
    <ClinicalTextForm
      label={editing ? "Guardar versión" : "Guardar plan"}
      save={async (form) => {
        const planDate = birthDateToIso(optionalText(form, "plan_date") ?? "");
        const title = optionalText(form, "title");
        if (!planDate)
          throw new FormValidationError(
            "Ingresá la fecha del plan en formato DD/MM/AAAA.",
          );
        if (!editing && !title)
          throw new FormValidationError("Ingresá el título del plan.");
        const macro = (name: string, label: string) => {
          const value = readNumeric(form, name, label, { allowZero: true });
          return value === null ? null : Number(value);
        };
        const file = form.get("file");
        const upload = file instanceof File && file.size > 0 ? file : null;
        if (
          upload &&
          (upload.type !== "application/pdf" || upload.size > MAX_BYTES)
        )
          throw new FormValidationError(
            "El PDF del plan debe ser un archivo PDF de hasta 10 MB.",
          );

        let pdfId = optionalText(form, "external_pdf_document_id");
        if (upload) {
          pdfId = crypto.randomUUID();
          const registered = await client.rpc("registrar_version_documento", {
            p_id: pdfId,
            p_patient_id: patientId,
            p_document_type: "plan",
            p_title:
              optionalText(form, "pdf_title") ?? upload.name.slice(0, 120),
            p_document_date: planDate,
            p_consultation_id: nullable(null),
            p_study_id: nullable(null),
            p_observations: nullable(null),
            p_size: upload.size,
            p_mime: upload.type,
            p_previous_version_id: nullable(null),
          });
          if (registered.error) throw registered.error;
          const stored = await client.storage
            .from(BUCKET)
            .upload(registered.data, upload, {
              contentType: upload.type,
              upsert: false,
            });
          if (stored.error) throw stored.error;
          const confirmed = await client.rpc("confirmar_adjunto_consulta", {
            p_document_id: pdfId,
          });
          if (confirmed.error) throw confirmed.error;
        }

        const content = {
          plan_date: planDate,
          objective: optionalText(form, "objective"),
          energy_kcal_day: macro("energy_kcal_day", "VCT"),
          protein_g_day: macro("protein_g_day", "proteínas"),
          carbs_g_day: macro("carbs_g_day", "hidratos"),
          fat_g_day: macro("fat_g_day", "grasas"),
          exchanges_distribution: optionalText(form, "exchanges_distribution"),
          exchanges_document_id: optionalText(form, "exchanges_document_id"),
          indications: optionalText(form, "indications"),
          food_guide: optionalText(form, "food_guide"),
          complementary_menu: optionalText(form, "complementary_menu"),
          external_pdf_document_id: pdfId,
        };
        const identity = {
          organization_id: organizationId,
          patient_id: patientId,
        };
        if (editing) {
          const { error } = await client
            .from("nutrition_plan_versions")
            .update(content)
            .match(identity)
            .eq("id", editing.id);
          if (error) throw error;
        } else {
          const planId = crypto.randomUUID();
          const plan = await client.from("nutrition_plans").insert({
            id: planId,
            ...identity,
            title: title ?? "",
            consultation_id: optionalText(form, "consultation_id"),
          });
          if (plan.error) throw plan.error;
          const version = await client
            .from("nutrition_plan_versions")
            .insert({ ...identity, plan_id: planId, ...content });
          if (version.error) throw version.error;
        }
        await onSaved();
      }}
    >
      <h3 className="text-h3 font-bold">
        {editing
          ? `Editar versión ${editing.version_number}`
          : "Nuevo plan alimentario"}
      </h3>
      <div className="grid gap-3 md:grid-cols-3">
        {!editing && (
          <>
            <Input label="Título" name="title" required />
            <Select label="Consulta de origen" name="consultation_id">
              <option value="">Sin consulta</option>
              {consultations.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {formatDate(entry.consultation_at)}
                </option>
              ))}
            </Select>
          </>
        )}
        <Input
          label="Fecha del plan"
          name="plan_date"
          hint="DD/MM/AAAA"
          defaultValue={formatDate(editing?.plan_date ?? todayInBuenosAires())}
          required
        />
        <Input
          label="Objetivo"
          name="objective"
          defaultValue={editing?.objective ?? ""}
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="font-bold">VCT y macros (opcionales)</legend>
        {!editing && suggestion && (
          <p className="text-small text-nf-gris-texto">
            Sugeridos desde la consulta del{" "}
            {formatDate(suggestion.consultation_at)}. Podés editarlos.
          </p>
        )}
        <div className="grid gap-3 md:grid-cols-4">
          <Input
            label="VCT (kcal/día)"
            name="energy_kcal_day"
            inputMode="decimal"
            defaultValue={localNumeric(base.energy_kcal_day)}
          />
          <Input
            label="Proteínas (g/día)"
            name="protein_g_day"
            inputMode="decimal"
            defaultValue={localNumeric(base.protein_g_day)}
          />
          <Input
            label="Hidratos (g/día)"
            name="carbs_g_day"
            inputMode="decimal"
            defaultValue={localNumeric(base.carbs_g_day)}
          />
          <Input
            label="Grasas (g/día)"
            name="fat_g_day"
            inputMode="decimal"
            defaultValue={localNumeric(base.fat_g_day)}
          />
        </div>
      </fieldset>
      <ClinicalText
        name="exchanges_distribution"
        label="Distribución de intercambios (texto)"
        value={editing?.exchanges_distribution}
      />
      <Select
        label="Archivo de intercambios"
        name="exchanges_document_id"
        defaultValue={editing?.exchanges_document_id ?? ""}
      >
        <option value="">Sin archivo</option>
        {exchangeFiles.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.title}
          </option>
        ))}
      </Select>
      <ClinicalText
        name="indications"
        label="Indicaciones"
        value={editing?.indications}
      />
      <ClinicalText
        name="food_guide"
        label="Guía alimentaria final"
        value={editing?.food_guide}
      />
      <ClinicalText
        name="complementary_menu"
        label="Menú complementario"
        value={editing?.complementary_menu}
      />
      <fieldset className="space-y-2">
        <legend className="font-bold">PDF del plan (armado en tu Excel)</legend>
        <div className="grid gap-3 md:grid-cols-3">
          <Select
            label="PDF ya subido"
            name="external_pdf_document_id"
            defaultValue={editing?.external_pdf_document_id ?? ""}
          >
            <option value="">Sin PDF</option>
            {planFiles.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.title}
              </option>
            ))}
          </Select>
          <div>
            <label className="block" htmlFor="plan-file">
              O subir un PDF nuevo (hasta 10 MB)
            </label>
            <input
              id="plan-file"
              name="file"
              type="file"
              accept="application/pdf"
              className="nf-field"
            />
          </div>
          <Input label="Título del PDF" name="pdf_title" />
        </div>
      </fieldset>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </ClinicalTextForm>
  );
}
