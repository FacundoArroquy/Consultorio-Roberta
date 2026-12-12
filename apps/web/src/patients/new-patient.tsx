import { zodResolver } from "@hookform/resolvers/zod";
import type { TablesInsert } from "@nutrifree/types";
import {
  ageOnDate,
  Button,
  Card,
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

export function NewPatient({
  client,
  organizationId,
  userId,
  selfAssignment,
}: {
  client: AuthClient;
  organizationId: string;
  userId: string;
  selfAssignment: boolean;
}) {
  const navigate = useNavigate();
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
      first_name: "",
      last_name: "",
      birth_date: "",
      national_id: "",
      phone: "",
      email: "",
      city: "",
      address: "",
      occupation: "",
      health_insurance: "",
      emergency_contact: "",
      responsible_professional_id: "",
      status: "activo",
    },
  });

  const blocker = useUnsavedChanges(
    isDirty || isSubmitting,
    () => saved.current,
  );
  const birthDate = useWatch({ control, name: "birth_date" });
  const age = ageOnDate(birthDateToIso(birthDate), today);

  useEffect(() => {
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
  }, [client, organizationId, userId, selfAssignment, loadAttempt, resetField]);

  async function save(values: PatientDraft): Promise<string | null> {
    if (pending.current || saved.current) return null;
    pending.current = true;
    setSaveError("");
    try {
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
      return id;
    } catch {
      setSaveError(
        "No pudimos confirmar el alta. Revisá tu conexión y probá de nuevo.",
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
                  state: { created: true },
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

          {professionals.kind === "loading" && (
            <p role="status">Cargando profesionales…</p>
          )}
          {professionals.kind === "error" && (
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
          {professionals.kind === "ready" && !options.length && (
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
            <Button type="submit" disabled={!options.length || isSubmitting}>
              {isSubmitting ? "Guardando…" : "Guardar y abrir ficha"}
            </Button>
          </div>
        </form>
      </Card>
      <UnsavedChangesDialog blocker={blocker} onSave={saveBeforeLeaving} />
    </>
  );
}
