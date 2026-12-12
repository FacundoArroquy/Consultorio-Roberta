import {
  Button,
  Card,
  DataTable,
  formatDate,
  Input,
  Select,
} from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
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

const kinds = {
  medications: "Medicación",
  supplements: "Suplementos",
} as const;
type Kind = keyof typeof kinds;
type Treatment = Tables<"medications"> | Tables<"supplements">;
type Operation = { kind: Kind; row: Treatment; action: "replace" | "close" };

const fields = {
  name: "Nombre",
  dose: "Dosis",
  frequency: "Frecuencia",
  indication: "Indicación",
  observations: "Observaciones",
} as const;

export function Treatments({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const cache = useQueryClient();
  const queryKey = ["treatments", organizationId, patientId];
  const [operation, setOperation] = useState<Operation | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [feedback, setFeedback] = useState<{ error: boolean; text: string }>();
  const blocker = useUnsavedChanges(dirty || busy);
  const result = useQuery({
    queryKey,
    retry: false,
    queryFn: async ({ signal }) => {
      const entries = await Promise.all(
        (Object.keys(kinds) as Kind[]).map(async (kind) => {
          const { data, error } = await client
            .from(kind)
            .select("*")
            .eq("organization_id", organizationId)
            .eq("patient_id", patientId)
            .is("archived_at", null)
            .order("started_on", { ascending: false, nullsFirst: false })
            .order("created_at", { ascending: false })
            .abortSignal(signal);
          if (error) throw error;
          return [kind, data] as const;
        }),
      );
      return Object.fromEntries(entries) as Record<Kind, Treatment[]>;
    },
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const rawStart = String(form.get("started_on") ?? "").trim();
    const rawEnd = String(form.get("ended_on") ?? "").trim();
    const started_on = rawStart ? birthDateToIso(rawStart) : null;
    const ended_on = rawEnd ? birthDateToIso(rawEnd) : null;
    const values = {
      name: String(form.get("name") ?? "").trim(),
      dose: String(form.get("dose") ?? "").trim() || null,
      frequency: String(form.get("frequency") ?? "").trim() || null,
      indication: String(form.get("indication") ?? "").trim() || null,
      observations: String(form.get("observations") ?? "").trim() || null,
    };
    const referenceStart = operation?.row.started_on ?? started_on;
    if (
      (rawStart && !started_on) ||
      (rawEnd && !ended_on) ||
      (operation && !ended_on) ||
      (ended_on && referenceStart && ended_on < referenceStart)
    ) {
      setFeedback({
        error: true,
        text: "Revisá las fechas. Usá DD/MM/AAAA y una fecha de fin igual o posterior al inicio.",
      });
      return;
    }
    if (operation?.action !== "close" && !values.name) {
      setFeedback({ error: true, text: "Ingresá el nombre." });
      return;
    }
    setBusy(true);
    setFeedback(undefined);
    try {
      if (operation && ended_on) {
        const { error } = await client.rpc("cerrar_tratamiento", {
          p_table: operation.kind,
          p_organization_id: organizationId,
          p_patient_id: patientId,
          p_record_id: operation.row.id,
          p_ended_on: ended_on,
          ...(operation.action === "replace" ? { p_replacement: values } : {}),
        });
        if (error) throw error;
      } else {
        const kind =
          form.get("kind") === "supplements" ? "supplements" : "medications";
        const { error } = await client.from(kind).insert({
          ...values,
          started_on,
          ended_on,
          organization_id: organizationId,
          patient_id: patientId,
        });
        if (error) throw error;
      }
      await cache.invalidateQueries({ queryKey });
      setDirty(false);
      setOperation(null);
      setRevision((current) => current + 1);
      setFeedback({ error: false, text: "Registro guardado." });
    } catch {
      setFeedback({
        error: true,
        text: "No pudimos guardar el registro. Tus cambios siguen en pantalla.",
      });
    } finally {
      setBusy(false);
    }
  }

  function begin(kind: Kind, row: Treatment, action: Operation["action"]) {
    setFeedback(undefined);
    setOperation({ kind, row, action });
  }

  if (result.isPending)
    return <p role="status">Cargando medicación y suplementos…</p>;
  if (!result.data)
    return (
      <Card>
        <p role="alert">No pudimos cargar los registros.</p>
        <Button onClick={() => void result.refetch()}>Reintentar</Button>
      </Card>
    );

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <h3 className="text-h2 font-bold">
          {operation
            ? operation.action === "replace"
              ? "Registrar cambio"
              : "Suspender registro"
            : "Nuevo registro"}
        </h3>
        {operation && (
          <p>
            {operation.row.name} · {kinds[operation.kind]}
          </p>
        )}
        <form
          key={`${operation?.row.id ?? "nuevo"}:${operation?.action ?? ""}:${revision}`}
          onChange={() => setDirty(true)}
          onSubmit={(event) => void submit(event)}
          className="space-y-3"
        >
          <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
            {!operation && (
              <Select label="Tipo de registro" name="kind">
                {Object.entries(kinds).map(([kind, label]) => (
                  <option key={kind} value={kind}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
            {operation?.action !== "close" &&
              (Object.keys(fields) as (keyof typeof fields)[]).map((field) => (
                <Input
                  key={field}
                  label={fields[field]}
                  name={field}
                  required={field === "name"}
                  defaultValue={operation?.row[field] ?? ""}
                />
              ))}
            {!operation && (
              <Input
                label="Fecha de inicio"
                name="started_on"
                hint="DD/MM/AAAA"
              />
            )}
            <Input
              label={operation ? "Fecha de cierre" : "Fecha de fin"}
              name="ended_on"
              hint="DD/MM/AAAA"
              required={Boolean(operation)}
            />
          </fieldset>
          {feedback && (
            <p
              role={feedback.error ? "alert" : "status"}
              className={
                feedback.error ? "text-estado-error" : "text-estado-exito"
              }
            >
              {feedback.text}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Guardando…" : "Guardar registro"}
            </Button>
            {(operation || dirty) && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setOperation(null);
                  setDirty(false);
                  setFeedback(undefined);
                  setRevision((current) => current + 1);
                }}
              >
                Descartar cambios del registro
              </Button>
            )}
          </div>
        </form>
      </Card>
      {(Object.keys(kinds) as Kind[]).map((kind) => (
        <Card key={kind} className="space-y-4">
          <h3 className="text-h2 font-bold">{kinds[kind]}</h3>
          {[false, true].map((historical) => {
            const rows = result.data[kind].filter(
              (row) => Boolean(row.ended_on) === historical,
            );
            const title = historical ? "Historial" : "Vigente";
            return (
              <div key={title} className="space-y-2">
                <h4 className="font-bold">{title}</h4>
                {rows.length ? (
                  <DataTable<Treatment>
                    caption={`${kinds[kind]} · ${title}`}
                    rows={rows}
                    rowKey={(row) => row.id}
                    columns={[
                      { id: "name", title: "Nombre", value: (row) => row.name },
                      { id: "dose", title: "Dosis", value: (row) => row.dose },
                      {
                        id: "frequency",
                        title: "Frecuencia",
                        value: (row) => row.frequency,
                      },
                      {
                        id: "indication",
                        title: "Indicación",
                        value: (row) => row.indication,
                      },
                      {
                        id: "observations",
                        title: "Observaciones",
                        value: (row) => row.observations,
                      },
                      {
                        id: "start",
                        title: "Inicio",
                        value: (row) => formatDate(row.started_on),
                      },
                      {
                        id: "end",
                        title: "Fin",
                        value: (row) => formatDate(row.ended_on),
                      },
                      ...(!historical
                        ? [
                            {
                              id: "actions",
                              title: "Acciones",
                              value: (row: Treatment) => (
                                <div className="flex flex-wrap gap-2">
                                  <Button
                                    variant="secondary"
                                    disabled={busy || dirty}
                                    onClick={() => begin(kind, row, "replace")}
                                  >
                                    Cambiar dosis
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    disabled={busy || dirty}
                                    onClick={() => begin(kind, row, "close")}
                                  >
                                    Suspender
                                  </Button>
                                </div>
                              ),
                            },
                          ]
                        : []),
                    ]}
                  />
                ) : (
                  <p className="text-nf-gris-texto">
                    {historical
                      ? "Sin registros cerrados."
                      : "Sin registros vigentes."}
                  </p>
                )}
              </div>
            );
          })}
        </Card>
      ))}
      <Link to={`/pacientes/${patientId}/ficha`}>Volver a la ficha</Link>
      <UnsavedChangesDialog blocker={blocker} />
    </div>
  );
}
