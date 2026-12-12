import { Button, Card, formatDate, Input, Select } from "@nutrifree/ui";
import { birthDateToIso } from "@nutrifree/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import {
  UnsavedChangesDialog,
  useUnsavedChanges,
} from "../layout/unsaved-changes";

const reasonFields = {
  consultation_reason: "Motivo de consulta",
  referral: "Derivación",
  expectations: "Expectativas",
  patient_goal: "Objetivo del paciente",
  family_work_context: "Contexto familiar y laboral",
} as const;
const conditionTypes = {
  patologia: "Patología",
  cirugia: "Cirugía",
  internacion: "Internación",
  alergia: "Alergia",
  intolerancia: "Intolerancia",
};
const categories = {
  cardiovascular: "Cardiovascular",
  diabetes: "Diabetes",
  dislipidemia: "Dislipidemia",
  hipertension: "Hipertensión",
  tiroidea: "Tiroides",
  celiaquia: "Celiaquía",
  digestiva: "Digestiva",
  hepatica: "Hepática",
  renal: "Renal",
  autoinmune: "Autoinmune",
  otra: "Otra",
};

type Section = "motivo" | "personales" | "familiares";

function text(data: FormData, name: string) {
  return String(data.get(name) ?? "").trim() || null;
}

export function ClinicalHistory({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const cache = useQueryClient();
  const queryKey = ["clinical-history", organizationId, patientId];
  const [dirty, setDirty] = useState<Section[]>([]);
  const [busy, setBusy] = useState<Section | null>(null);
  const [feedback, setFeedback] = useState<{
    section: Section;
    text: string;
    error?: boolean;
  }>();
  const [editingCondition, setEditingCondition] = useState("");
  const [editingFamily, setEditingFamily] = useState("");
  const [revision, setRevision] = useState({ personales: 0, familiares: 0 });
  const blocker = useUnsavedChanges(dirty.length > 0 || busy !== null);

  const query = useQuery({
    queryKey,
    retry: false,
    queryFn: async ({ signal }) => {
      const [history, conditions, family] = await Promise.all([
        client
          .from("clinical_histories")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("patient_id", patientId)
          .is("archived_at", null)
          .abortSignal(signal)
          .maybeSingle(),
        client
          .from("patient_conditions")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("patient_id", patientId)
          .is("archived_at", null)
          .order("created_at")
          .abortSignal(signal),
        client
          .from("family_histories")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("patient_id", patientId)
          .is("archived_at", null)
          .order("created_at")
          .abortSignal(signal),
      ]);
      if (history.error || conditions.error || family.error)
        throw history.error ?? conditions.error ?? family.error;
      return {
        history: history.data,
        conditions: conditions.data,
        family: family.data,
      };
    },
  });

  function markDirty(section: Section) {
    setDirty((current) =>
      current.includes(section) ? current : [...current, section],
    );
  }

  async function persist(
    section: Section,
    operation: () => PromiseLike<{ error: unknown }>,
  ) {
    if (busy) return;
    setBusy(section);
    setFeedback(undefined);
    try {
      const result = await operation();
      if (result.error) throw result.error;
      await cache.invalidateQueries({ queryKey });
      setDirty((current) => current.filter((item) => item !== section));
      if (section === "personales") setEditingCondition("");
      if (section === "familiares") setEditingFamily("");
      if (section !== "motivo")
        setRevision((value) => ({ ...value, [section]: value[section] + 1 }));
      setFeedback({ section, text: "Sección guardada." });
    } catch {
      setFeedback({
        section,
        text: "No pudimos guardar la sección. Podés volver a intentarlo.",
        error: true,
      });
    } finally {
      setBusy(null);
    }
  }

  function message(section: Section) {
    return feedback?.section === section ? (
      <p
        role={feedback.error ? "alert" : "status"}
        className={feedback.error ? "text-estado-error" : "text-estado-exito"}
      >
        {feedback.text}
      </p>
    ) : null;
  }

  if (query.isPending) return <p role="status">Cargando antecedentes…</p>;
  if (!query.data)
    return (
      <Card>
        <p role="alert">No pudimos cargar los antecedentes.</p>
        <Button onClick={() => void query.refetch()}>Reintentar</Button>
      </Card>
    );

  const { history, conditions, family } = query.data;
  const condition = conditions.find((row) => row.id === editingCondition);
  const relative = family.find((row) => row.id === editingFamily);
  const identity = { organization_id: organizationId, patient_id: patientId };

  function saveReason(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      consultation_reason: text(form, "consultation_reason"),
      referral: text(form, "referral"),
      expectations: text(form, "expectations"),
      patient_goal: text(form, "patient_goal"),
      family_work_context: text(form, "family_work_context"),
    };
    void persist("motivo", () =>
      history
        ? client
            .from("clinical_histories")
            .update(values)
            .eq("id", history.id)
            .eq("organization_id", organizationId)
            .eq("patient_id", patientId)
            .select("id")
            .single()
        : client.from("clinical_histories").insert({ ...identity, ...values }),
    );
  }

  function saveCondition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const rawDate = text(form, "event_on");
    const event_on = rawDate ? birthDateToIso(rawDate) : null;
    const description = text(form, "description");
    const condition_type = String(form.get("condition_type"));
    const category = text(form, "category");
    if (
      !description ||
      (rawDate && !event_on) ||
      (condition_type === "patologia" && !category)
    ) {
      setFeedback({
        section: "personales",
        error: true,
        text: "Ingresá el detalle y, para patologías, la categoría. Si cargás una fecha, usá DD/MM/AAAA.",
      });
      return;
    }
    const active = text(form, "is_active");
    const values = {
      condition_type,
      category,
      description,
      event_on,
      is_active: active === null ? null : active === "si",
      observations: text(form, "observations"),
    };
    void persist("personales", () =>
      condition
        ? client
            .from("patient_conditions")
            .update(values)
            .eq("id", condition.id)
            .eq("organization_id", organizationId)
            .eq("patient_id", patientId)
            .select("id")
            .single()
        : client.from("patient_conditions").insert({ ...identity, ...values }),
    );
  }

  function saveFamily(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const description = text(form, "description");
    if (!description) return;
    const values = {
      description,
      relationship: text(form, "relationship"),
      category: text(form, "category"),
      observations: text(form, "observations"),
    };
    void persist("familiares", () =>
      relative
        ? client
            .from("family_histories")
            .update(values)
            .eq("id", relative.id)
            .eq("organization_id", organizationId)
            .eq("patient_id", patientId)
            .select("id")
            .single()
        : client.from("family_histories").insert({ ...identity, ...values }),
    );
  }

  return (
    <div className="mt-4 space-y-4">
      <nav aria-label="Secciones de la ficha" className="flex flex-wrap gap-4">
        <a href="#motivo">Motivo</a>
        <a href="#antecedentes-personales">Antecedentes personales</a>
        <a href="#antecedentes-familiares">Antecedentes familiares</a>
      </nav>
      <Card className="space-y-4" id="motivo">
        <h3 className="text-h2 font-bold">Motivo de consulta</h3>
        <Link to={`/pacientes/${patientId}/editar`}>Editar identificación</Link>
        <form
          className="space-y-3"
          onChange={() => markDirty("motivo")}
          onSubmit={saveReason}
        >
          <fieldset
            disabled={Boolean(busy)}
            className="grid gap-3 sm:grid-cols-2"
          >
            {(Object.keys(reasonFields) as (keyof typeof reasonFields)[]).map(
              (field) => (
                <TextArea
                  key={field}
                  name={field}
                  label={reasonFields[field]}
                  value={history?.[field]}
                />
              ),
            )}
          </fieldset>
          {message("motivo")}
          <Button type="submit" disabled={Boolean(busy)}>
            Guardar motivo
          </Button>
        </form>
      </Card>
      <Card className="space-y-4" id="antecedentes-personales">
        <h3 className="text-h2 font-bold">Antecedentes personales</h3>
        {conditions.length === 0 && (
          <p>Todavía no cargaste antecedentes personales.</p>
        )}
        <ul className="space-y-2">
          {conditions.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-nf-linea py-2"
            >
              <span>
                {
                  conditionTypes[
                    row.condition_type as keyof typeof conditionTypes
                  ]
                }{" "}
                · {row.description}
              </span>
              <Button
                variant="secondary"
                disabled={Boolean(busy) || dirty.includes("personales")}
                onClick={() => setEditingCondition(row.id)}
              >
                Editar<span className="sr-only"> {row.description}</span>
              </Button>
            </li>
          ))}
        </ul>
        <form
          key={`personales:${editingCondition}:${revision.personales}`}
          onChange={() => markDirty("personales")}
          onSubmit={saveCondition}
          className="space-y-3"
        >
          <fieldset
            disabled={Boolean(busy)}
            className="grid gap-3 sm:grid-cols-2"
          >
            <Select
              label="Tipo de antecedente"
              name="condition_type"
              defaultValue={condition?.condition_type ?? "patologia"}
            >
              {Object.entries(conditionTypes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Category value={condition?.category} />
            <Input
              label="Detalle del antecedente"
              name="description"
              defaultValue={condition?.description}
              required
            />
            <Input
              label="Fecha del antecedente"
              name="event_on"
              hint="DD/MM/AAAA"
              defaultValue={
                condition?.event_on ? formatDate(condition.event_on) : ""
              }
            />
            <Select
              label="Vigencia"
              name="is_active"
              defaultValue={
                condition?.is_active == null
                  ? ""
                  : condition.is_active
                    ? "si"
                    : "no"
              }
            >
              <option value="">Sin indicar</option>
              <option value="si">Vigente</option>
              <option value="no">Resuelto</option>
            </Select>
            <TextArea
              name="observations"
              label="Observaciones del antecedente"
              value={condition?.observations}
            />
          </fieldset>
          {message("personales")}
          <Button type="submit" disabled={Boolean(busy)}>
            {condition ? "Guardar antecedente" : "Agregar antecedente"}
          </Button>
          {condition && (
            <Button
              variant="secondary"
              className="ml-2"
              disabled={Boolean(busy)}
              onClick={() => {
                setEditingCondition("");
                setDirty((current) =>
                  current.filter((item) => item !== "personales"),
                );
              }}
            >
              Cancelar edición
            </Button>
          )}
        </form>
      </Card>
      <Card className="space-y-4" id="antecedentes-familiares">
        <h3 className="text-h2 font-bold">Antecedentes familiares</h3>
        {family.length === 0 && (
          <p>Todavía no cargaste antecedentes familiares.</p>
        )}
        <ul className="space-y-2">
          {family.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-nf-linea py-2"
            >
              <span>
                {row.relationship ? `${row.relationship} · ` : ""}
                {row.description}
              </span>
              <Button
                variant="secondary"
                disabled={Boolean(busy) || dirty.includes("familiares")}
                onClick={() => setEditingFamily(row.id)}
              >
                Editar<span className="sr-only"> {row.description}</span>
              </Button>
            </li>
          ))}
        </ul>
        <form
          key={`familiares:${editingFamily}:${revision.familiares}`}
          onChange={() => markDirty("familiares")}
          onSubmit={saveFamily}
          className="space-y-3"
        >
          <fieldset
            disabled={Boolean(busy)}
            className="grid gap-3 sm:grid-cols-2"
          >
            <Input
              label="Parentesco"
              name="relationship"
              defaultValue={relative?.relationship ?? ""}
            />
            <Category value={relative?.category} />
            <Input
              label="Detalle del antecedente familiar"
              name="description"
              defaultValue={relative?.description}
              required
            />
            <TextArea
              name="observations"
              label="Observaciones del antecedente familiar"
              value={relative?.observations}
            />
          </fieldset>
          {message("familiares")}
          <Button type="submit" disabled={Boolean(busy)}>
            {relative
              ? "Guardar antecedente familiar"
              : "Agregar antecedente familiar"}
          </Button>
          {relative && (
            <Button
              variant="secondary"
              className="ml-2"
              disabled={Boolean(busy)}
              onClick={() => {
                setEditingFamily("");
                setDirty((current) =>
                  current.filter((item) => item !== "familiares"),
                );
              }}
            >
              Cancelar edición
            </Button>
          )}
        </form>
      </Card>
      <UnsavedChangesDialog blocker={blocker} />
    </div>
  );
}

function Category({ value }: { value?: string | null }) {
  return (
    <Select label="Categoría" name="category" defaultValue={value ?? ""}>
      <option value="">Sin indicar</option>
      {Object.entries(categories).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </Select>
  );
}

function TextArea({
  name,
  label,
  value,
}: {
  name: string;
  label: string;
  value?: string | null;
}) {
  return (
    <label className="block">
      {label}
      <textarea
        name={name}
        rows={3}
        defaultValue={value ?? ""}
        className="nf-field"
      />
    </label>
  );
}
