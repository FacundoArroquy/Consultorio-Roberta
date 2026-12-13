import { Button, Card, Input, Select } from "@nutrifree/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import {
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";
import { AuditSection } from "../audit/audit-log";
import { ImporterSection } from "../importer/importer";
import { headerFromConfig } from "../reports/report-model";
import { MfaSection } from "./mfa";
import { MethodsSection } from "./methods";
import {
  WEEKDAYS,
  canChangeMember,
  parseMinutes,
  readWorkingHours,
  roleLabels,
  validateWorkingHours,
} from "./settings-logic";
import type { WorkingHours } from "./settings-logic";

type Role = keyof typeof roleLabels;

export function Settings({
  client,
  organizationId,
  userId,
  role,
}: {
  client: AuthClient;
  organizationId: string;
  userId: string;
  role: Role;
}) {
  return (
    <div className="space-y-6">
      <h2 className="text-h2 font-bold">Configuración</h2>
      <ProfileSection client={client} userId={userId} />
      <MfaSection client={client} />
      {role === "admin" && (
        <>
          <OrganizationSection
            client={client}
            organizationId={organizationId}
          />
          <MembersSection
            client={client}
            organizationId={organizationId}
            userId={userId}
          />
          <ImporterSection client={client} organizationId={organizationId} />
          <AuditSection client={client} organizationId={organizationId} />
        </>
      )}
      {role !== "administrativo" && (
        <MethodsSection
          client={client}
          organizationId={organizationId}
          canManage={role === "admin"}
        />
      )}
      {role !== "admin" && (
        <p className="text-small text-nf-gris-texto">
          El consultorio, los miembros y los métodos de cálculo los administra
          la administradora. Si necesitás un cambio, pedíselo a ella.
        </p>
      )}
    </div>
  );
}

function ProfileSection({
  client,
  userId,
}: {
  client: AuthClient;
  userId: string;
}) {
  const cache = useQueryClient();
  const queryKey = ["profile", userId];
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("profiles")
        .select("full_name, professional_title, license_number, isak_level")
        .eq("id", userId)
        .abortSignal(signal)
        .single();
      if (error) throw error;
      return data;
    },
  });
  if (query.isPending) return <p role="status">Cargando tus datos…</p>;
  if (!query.data) return <p role="alert">No pudimos cargar tus datos.</p>;
  const row = query.data;
  return (
    <ClinicalTextForm
      label="Guardar mis datos"
      save={async (form) => {
        const fullName = optionalText(form, "full_name");
        if (!fullName) throw new FormValidationError("Ingresá tu nombre.");
        const { data, error } = await client
          .from("profiles")
          .update({
            full_name: fullName,
            professional_title: optionalText(form, "professional_title"),
            license_number: optionalText(form, "license_number"),
            isak_level: optionalText(form, "isak_level"),
          })
          .eq("id", userId)
          .select("id");
        if (error || !data.length)
          throw new FormValidationError("No pudimos guardar tus datos.");
        await cache.invalidateQueries({ queryKey });
      }}
    >
      <h3 className="text-h3 font-bold">Mis datos profesionales</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <Input
          label="Nombre"
          name="full_name"
          defaultValue={row.full_name}
          required
        />
        <Input
          label="Título (ej. Lic. en Nutrición)"
          name="professional_title"
          defaultValue={row.professional_title ?? ""}
        />
        <Input
          label="Matrícula (ej. M.P. 2313)"
          name="license_number"
          defaultValue={row.license_number ?? ""}
        />
        <Input
          label="Nivel ISAK"
          name="isak_level"
          defaultValue={row.isak_level ?? ""}
        />
      </div>
    </ClinicalTextForm>
  );
}

function OrganizationSection({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const cache = useQueryClient();
  const queryKey = ["organization-settings", organizationId];
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("organizations")
        .select(
          "name, report_header, default_appointment_minutes, working_hours",
        )
        .eq("id", organizationId)
        .abortSignal(signal)
        .single();
      if (error) throw error;
      return data;
    },
  });
  const [hours, setHours] = useState<WorkingHours | null>(null);
  if (query.isPending) return <p role="status">Cargando el consultorio…</p>;
  if (!query.data) return <p role="alert">No pudimos cargar el consultorio.</p>;
  const row = query.data;
  const header = headerFromConfig(row.report_header);
  const current = hours ?? readWorkingHours(row.working_hours);
  const setDay = (day: string, value: { open: string; close: string } | null) =>
    setHours({ ...current, [day]: value });

  return (
    <ClinicalTextForm
      label="Guardar el consultorio"
      save={async (form) => {
        const name = optionalText(form, "name");
        if (!name)
          throw new FormValidationError("Ingresá el nombre del consultorio.");
        const minutesText = optionalText(form, "minutes");
        const minutes = minutesText === null ? null : parseMinutes(minutesText);
        if (minutesText !== null && minutes === null)
          throw new FormValidationError(
            "La duración del turno tiene que ser un número entero de minutos, entre 5 y 480.",
          );
        const problem = validateWorkingHours(current);
        if (problem) throw new FormValidationError(problem);
        const { data, error } = await client
          .from("organizations")
          .update({
            name,
            default_appointment_minutes: minutes,
            report_header: {
              professional: optionalText(form, "professional"),
              license: optionalText(form, "license"),
              certification: optionalText(form, "certification"),
              social: optionalText(form, "social"),
            },
            working_hours: current,
          })
          .eq("id", organizationId)
          .select("id");
        if (error || !data.length)
          throw new FormValidationError(
            "No tenés permiso para cambiar esto. Pedíselo a la administradora.",
          );
        await Promise.all([
          cache.invalidateQueries({ queryKey }),
          cache.invalidateQueries({
            queryKey: ["organization-minutes", organizationId],
          }),
          cache.invalidateQueries({ queryKey: ["report-context"] }),
          cache.invalidateQueries({
            queryKey: ["report-header", organizationId],
          }),
        ]);
      }}
    >
      <h3 className="text-h3 font-bold">Consultorio</h3>
      <Input
        label="Nombre del consultorio"
        name="name"
        defaultValue={row.name}
        required
      />
      <fieldset className="space-y-2">
        <legend className="font-bold">Encabezado de los informes</legend>
        <div className="grid gap-3 md:grid-cols-2">
          <Input
            label="Profesional"
            name="professional"
            defaultValue={header.professional}
          />
          <Input
            label="Matrícula"
            name="license"
            defaultValue={header.license}
          />
          <Input
            label="Certificación"
            name="certification"
            defaultValue={header.certification}
          />
          <Input label="Redes" name="social" defaultValue={header.social} />
        </div>
        <p className="text-small text-nf-gris-texto">
          Se usa en los PDF de evolución, estudios, antropometría y menús.
        </p>
      </fieldset>
      <Input
        label="Duración de los turnos (minutos)"
        name="minutes"
        inputMode="numeric"
        defaultValue={row.default_appointment_minutes ?? ""}
      />
      <fieldset className="space-y-2">
        <legend className="font-bold">Horarios de atención</legend>
        {WEEKDAYS.map(([day, label]) => {
          const entry = current[day];
          return (
            <div key={day} className="flex flex-wrap items-end gap-3">
              <label className="flex min-h-touch w-40 items-center gap-2">
                <input
                  type="checkbox"
                  checked={entry !== null}
                  onChange={(event) =>
                    setDay(
                      day,
                      event.target.checked
                        ? { open: "09:00", close: "18:00" }
                        : null,
                    )
                  }
                />
                {label}
              </label>
              {entry && (
                <>
                  <Input
                    label={`Apertura del ${label.toLowerCase()}`}
                    type="time"
                    value={entry.open}
                    onChange={(event) =>
                      setDay(day, { ...entry, open: event.target.value })
                    }
                  />
                  <Input
                    label={`Cierre del ${label.toLowerCase()}`}
                    type="time"
                    value={entry.close}
                    onChange={(event) =>
                      setDay(day, { ...entry, close: event.target.value })
                    }
                  />
                </>
              )}
            </div>
          );
        })}
      </fieldset>
    </ClinicalTextForm>
  );
}

function MembersSection({
  client,
  organizationId,
  userId,
}: {
  client: AuthClient;
  organizationId: string;
  userId: string;
}) {
  const cache = useQueryClient();
  const queryKey = ["members", organizationId];
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("organization_members")
        .select(
          "id, user_id, role, profiles!organization_members_user_id_fkey!inner(full_name)",
        )
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .abortSignal(signal);
      if (error) throw error;
      return data.sort((a, b) =>
        a.profiles.full_name.localeCompare(b.profiles.full_name, "es-AR"),
      );
    },
  });

  async function change(
    id: string,
    patch: { role: Role } | { archived_at: string },
  ) {
    setMessage(undefined);
    const { data, error } = await client
      .from("organization_members")
      .update(patch)
      .eq("id", id)
      .select("id");
    if (error || !data.length) {
      setMessage({
        ok: false,
        text:
          error?.code === "23514"
            ? "La organización necesita al menos una administradora activa."
            : "No pudimos guardar el cambio.",
      });
      return;
    }
    await Promise.all([
      cache.invalidateQueries({ queryKey }),
      cache.invalidateQueries({ queryKey: ["professionals", organizationId] }),
    ]);
  }

  return (
    <Card className="space-y-3">
      <h3 className="text-h3 font-bold">Miembros y roles</h3>
      {query.isPending && <p role="status">Cargando…</p>}
      {query.isError && <p role="alert">No pudimos cargar los miembros.</p>}
      {message && <p role={message.ok ? "status" : "alert"}>{message.text}</p>}
      <ul className="space-y-3">
        {query.data?.map((member) => {
          const editable = canChangeMember(member.user_id, userId);
          return (
            <li key={member.id} className="flex flex-wrap items-end gap-3">
              <span className="min-w-48 font-bold wrap-anywhere">
                {member.profiles.full_name}
                {!editable && " (vos)"}
              </span>
              <Select
                label={`Rol de ${member.profiles.full_name}`}
                value={member.role}
                disabled={!editable}
                onChange={(event) =>
                  void change(member.id, { role: event.target.value as Role })
                }
              >
                {Object.entries(roleLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              {editable && (
                <Button
                  variant="secondary"
                  aria-label={`Desactivar a ${member.profiles.full_name}`}
                  onClick={() => {
                    if (
                      window.confirm(
                        `¿Desactivar a ${member.profiles.full_name}? Pierde el acceso al consultorio.`,
                      )
                    )
                      void change(member.id, {
                        archived_at: new Date().toISOString(),
                      });
                  }}
                >
                  Desactivar
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-small text-nf-gris-texto">
        Para sumar a alguien nueva, primero hay que invitarla desde el panel de
        autenticación: la invitación por correo se habilita al conectar el
        proyecto real (Fase 9).
      </p>
    </Card>
  );
}
