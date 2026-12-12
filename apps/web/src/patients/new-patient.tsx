import { useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import type {
  Database,
  Tables,
  TablesInsert,
  TablesUpdate,
} from "@nutrifree/types";
import {
  ageOnDate,
  Button,
  Card,
  Dialog,
  formatDate,
  Input,
  Select,
  toLocalDate,
} from "@nutrifree/ui";
import {
  birthDateToIso,
  patientSchema,
  patientStatuses,
} from "@nutrifree/validation";
import type { PatientDraft, PatientFormValues } from "@nutrifree/validation";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import type { AuthClient } from "../auth/client";
import {
  UnsavedChangesDialog,
  useUnsavedChanges,
} from "../layout/unsaved-changes";

const labels = {
  first_name: "Nombre",
  last_name: "Apellido",
  birth_date: "Fecha de nacimiento",
  national_id: "DNI",
  phone: "Teléfono",
  email: "Correo",
  city: "Localidad",
  address: "Domicilio",
  occupation: "Ocupación",
  health_insurance: "Obra social y número de afiliado",
  emergency_contact: "Contacto de emergencia",
  responsible_professional_id: "Profesional responsable",
  status: "Estado",
} as const;

const optionalFields = [
  ["national_id", { inputMode: "numeric" }],
  ["phone", { type: "tel" }],
  ["email", { type: "email" }],
  ["city", {}],
  ["address", {}],
  ["occupation", {}],
  ["health_insurance", {}],
  ["emergency_contact", { hint: "Nombre y teléfono." }],
] as const;

type Professional = { id: string; name: string };
type Professionals =
  { kind: "loading" | "error" } | { kind: "ready"; values: Professional[] };

type Match =
  Database["public"]["Functions"]["buscar_duplicados_paciente"]["Returns"][number];

export function NewPatient({
  client,
  organizationId,
  userId,
  selfAssignment,
  existing,
}: {
  client: AuthClient;
  organizationId: string;
  userId: string;
  selfAssignment: boolean;
  existing?: Tables<"patients"> & { professionalName: string | null };
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [duplicates, setDuplicates] = useState<Match[]>([]);
  const duplicateDecision = useRef<((decision: boolean) => void) | null>(null);
  useEffect(() => () => duplicateDecision.current?.(false), []);
  const [professionals, setProfessionals] = useState<Professionals>({
    kind: "loading",
  });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveError, setSaveError] = useState("");
  const pending = useRef(false);
  const requestId = useRef<string | null>(null);
  const saved = useRef(false);

  const today = toLocalDate(new Date()) ?? "";
  const {
    register,
    control,
    formState: { errors, isDirty, isSubmitting },
    handleSubmit,
    resetField,
  } = useForm<PatientFormValues, undefined, PatientDraft>({
    resolver: zodResolver(patientSchema(today)),
    mode: "onBlur",
    defaultValues: {
      first_name: existing?.first_name ?? "",
      last_name: existing?.last_name ?? "",
      birth_date: existing ? formatDate(existing.birth_date) : "",
      national_id: existing?.national_id ?? "",
      phone: existing?.phone ?? "",
      email: existing?.email ?? "",
      city: existing?.city ?? "",
      address: existing?.address ?? "",
      occupation: existing?.occupation ?? "",
      health_insurance: existing?.health_insurance ?? "",
      emergency_contact: existing?.emergency_contact ?? "",
      responsible_professional_id: existing?.responsible_professional_id ?? "",
      status:
        existing && Object.hasOwn(patientStatuses, existing.status)
          ? (existing.status as PatientFormValues["status"])
          : "activo",
    },
  });

  const blocker = useUnsavedChanges(
    isDirty || isSubmitting,
    () => saved.current,
  );
  const birthDate = useWatch({ control, name: "birth_date" });
  const age = ageOnDate(birthDateToIso(birthDate), today);

  useEffect(() => {
    if (existing) return;
    const controller = new AbortController();
    void (async () => {
      let query = client
        .from("organization_members")
        .select(
          "user_id, profiles!organization_members_user_id_fkey!inner(full_name)",
        )
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .in("role", ["admin", "nutricionista"]);
      if (selfAssignment) query = query.eq("user_id", userId);

      const { data, error } = await query.abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (error) {
        setProfessionals({ kind: "error" });
        return;
      }
      const values = data.map((entry) => ({
        id: entry.user_id,
        name: entry.profiles.full_name,
      }));
      values.sort((left, right) =>
        left.name.localeCompare(right.name, "es-AR"),
      );
      setProfessionals({ kind: "ready", values });
      if (values.length === 1)
        resetField("responsible_professional_id", {
          defaultValue: values[0].id,
        });
    })().catch(() => {
      if (!controller.signal.aborted) setProfessionals({ kind: "error" });
    });
    return () => controller.abort();
  }, [
    client,
    organizationId,
    userId,
    selfAssignment,
    loadAttempt,
    resetField,
    existing,
  ]);

  function decideDuplicate(continueSaving: boolean) {
    duplicateDecision.current?.(continueSaving);
    duplicateDecision.current = null;
    setDuplicates([]);
  }

  async function save(values: PatientDraft): Promise<string | null> {
    if (pending.current || saved.current) return null;
    pending.current = true;
    setSaveError("");
    try {
      const { data: matches, error: lookupError } = await client.rpc(
        "buscar_duplicados_paciente",
        {
          p_organization_id: organizationId,
          p_first_name: values.first_name,
          p_last_name: values.last_name,
          p_birth_date: values.birth_date,
          ...(values.national_id ? { p_national_id: values.national_id } : {}),
          ...(existing
            ? { p_patient_id: existing.id }
            : requestId.current
              ? { p_patient_id: requestId.current }
              : {}),
        },
      );
      if (lookupError) throw lookupError;
      if (
        matches.length &&
        !(await new Promise<boolean>((resolve) => {
          duplicateDecision.current = resolve;
          setDuplicates(matches);
        }))
      )
        return null;

      if (existing) {
        // La reasignación se maneja por separado. El formulario conserva al responsable.
        const editable: TablesUpdate<"patients"> = { ...values };
        delete editable.responsible_professional_id;
        const { data, error } = await client
          .from("patients")
          .update({
            ...editable,
            status:
              existing.status === "archivado" ? "archivado" : editable.status,
          })
          .eq("id", existing.id)
          .eq("organization_id", organizationId)
          .select("id")
          .maybeSingle();
        if (error || !data) throw error ?? new Error("Paciente no disponible");
        saved.current = true;
        void queryClient.invalidateQueries({
          queryKey: ["patients", organizationId],
        });
        void queryClient.invalidateQueries({
          queryKey: ["patient-edit", organizationId, existing.id],
        });
        return data.id;
      }
      const id = (requestId.current ??= window.crypto.randomUUID());
      const payload: TablesInsert<"patients"> = {
        ...values,
        id,
        organization_id: organizationId,
      };
      const { error } = await client.from("patients").insert(payload);
      if (error) {
        // Una respuesta perdida puede dejar un alta confirmada. Solo retomamos la fila
        // del mismo intento y autor bajo las políticas de la organización activa.
        const { data } = await client
          .from("patients")
          .select("id")
          .eq("id", id)
          .eq("organization_id", organizationId)
          .eq("created_by", userId)
          .maybeSingle();
        if (!data) {
          setSaveError(
            "No pudimos guardar el paciente. Revisá los datos y probá de nuevo.",
          );
          return null;
        }
      }
      saved.current = true;
      void queryClient.invalidateQueries({
        queryKey: ["patients", organizationId],
      });
      return id;
    } catch {
      setSaveError(
        "No pudimos guardar el paciente. Revisá los datos y probá de nuevo.",
      );
      return null;
    } finally {
      pending.current = false;
    }
  }

  async function saveBeforeLeaving(): Promise<boolean> {
    let completed = false;
    await handleSubmit(async (values) => {
      completed = Boolean(await save(values));
    })();
    return completed;
  }

  const fieldErrors = Object.keys(errors) as (keyof PatientFormValues)[];
  const options = professionals.kind === "ready" ? professionals.values : [];

  return (
    <>
      <Card>
        <form
          noValidate
          className="space-y-6"
          onSubmit={(event) =>
            void handleSubmit(async (values) => {
              const id = await save(values);
              if (id)
                await navigate(`/pacientes/${id}/ficha`, {
                  replace: true,
                  state: { created: !existing, updated: !!existing },
                });
            })(event)
          }
        >
          {fieldErrors.length > 1 && (
            <div
              role="alert"
              className="rounded-control bg-estado-error-fondo p-3 text-estado-error"
            >
              <p className="font-bold">Revisá {fieldErrors.length} campos.</p>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-2">
                {fieldErrors.map((field) => (
                  <li key={field}>
                    <a href={`#patient-${field}`}>{labels[field]}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {saveError && (
            <p
              role="alert"
              className="rounded-control bg-estado-error-fondo p-3 text-estado-error"
            >
              {saveError}
            </p>
          )}
          <fieldset disabled={isSubmitting} className="space-y-6">
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 text-h2 font-bold">
                Identificación y contacto
              </legend>
              <Input
                id="patient-first_name"
                label={labels.first_name}
                required
                maxLength={80}
                error={errors.first_name?.message}
                {...register("first_name")}
              />
              <Input
                id="patient-last_name"
                label={labels.last_name}
                required
                maxLength={80}
                error={errors.last_name?.message}
                {...register("last_name")}
              />
              <div>
                <Input
                  id="patient-birth_date"
                  label={labels.birth_date}
                  required
                  hint="DD/MM/AAAA"
                  error={errors.birth_date?.message}
                  {...register("birth_date")}
                />
                {age !== null && (
                  <p className="mt-1 text-small text-nf-gris-texto">
                    Edad calculada: {age} {age === 1 ? "año" : "años"}.
                  </p>
                )}
                {age !== null && age > 110 && (
                  <p
                    role="status"
                    className="mt-1 rounded-control bg-estado-aviso-fondo p-2 text-small"
                  >
                    Revisá la fecha de nacimiento. La edad calculada supera los
                    110 años.
                  </p>
                )}
              </div>
              {optionalFields.map(([field, attributes]) => (
                <Input
                  key={field}
                  id={`patient-${field}`}
                  label={labels[field]}
                  error={errors[field]?.message}
                  {...attributes}
                  {...register(field)}
                />
              ))}
            </fieldset>
            <fieldset className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 text-h2 font-bold">Atención</legend>
              {existing ? (
                <div>
                  <p className="text-small">Profesional responsable</p>
                  <p className="mt-1">{existing.professionalName ?? "—"}</p>
                  <input
                    type="hidden"
                    {...register("responsible_professional_id")}
                  />
                </div>
              ) : (
                <Select
                  id="patient-responsible_professional_id"
                  label={labels.responsible_professional_id}
                  required
                  disabled={!options.length}
                  error={errors.responsible_professional_id?.message}
                  {...register("responsible_professional_id")}
                >
                  <option value="">Elegí una opción</option>
                  {options.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              )}
              <Select
                id="patient-status"
                label={labels.status}
                required
                error={errors.status?.message}
                {...register("status")}
              >
                {Object.entries(patientStatuses).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </fieldset>
          </fieldset>

          {!existing && professionals.kind === "loading" && (
            <p role="status">Cargando profesionales…</p>
          )}
          {!existing && professionals.kind === "error" && (
            <div className="space-y-2">
              <p role="alert" className="text-estado-error">
                No se pudieron cargar los profesionales.
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setProfessionals({ kind: "loading" });
                  setLoadAttempt((count) => count + 1);
                }}
              >
                Reintentar
              </Button>
            </div>
          )}
          {!existing && professionals.kind === "ready" && !options.length && (
            <p role="status">
              No hay profesionales activos para asignar en esta organización.
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-nf-linea pt-4">
            <Link
              className="nf-button nf-button-secondary no-underline"
              to="/pacientes"
            >
              Cancelar
            </Link>
            <Button
              type="submit"
              disabled={(!existing && !options.length) || isSubmitting}
            >
              {isSubmitting
                ? "Guardando…"
                : existing
                  ? "Guardar cambios"
                  : "Guardar y abrir ficha"}
            </Button>
          </div>
        </form>
      </Card>
      <UnsavedChangesDialog blocker={blocker} onSave={saveBeforeLeaving} />
      <Dialog
        title="Puede que ya exista este paciente"
        open={duplicates.length > 0}
        description="Revisá las fichas que coinciden antes de guardar."
        onClose={() => decideDuplicate(false)}
      >
        <ul className="mb-4 space-y-2">
          {duplicates.map((match) => (
            <li
              key={match.id}
              className="rounded-control border border-nf-linea p-3"
            >
              <p className="font-bold">
                {match.first_name} {match.last_name}
              </p>
              <p>{formatDate(match.birth_date)}</p>
              <Link
                to={`/pacientes/${match.id}/ficha`}
                onClick={() => {
                  saved.current = true;
                  decideDuplicate(false);
                  if (blocker.state === "blocked") blocker.reset();
                }}
              >
                Abrir la existente
                <span className="sr-only">
                  {" "}
                  de {match.first_name} {match.last_name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Button onClick={() => decideDuplicate(true)}>
          Es otra persona, continuar
        </Button>
      </Dialog>
    </>
  );
}
