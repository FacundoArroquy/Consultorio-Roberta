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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { FormEvent } from "react";
import type { AuthClient } from "../auth/client";
import {
  addMinutes,
  confirmationText,
  overlapMessage,
  partsOf,
  shift,
  statusLabels,
  toInstant,
  typeLabels,
  visibleDays,
} from "./calendar-logic";
import type { View } from "./calendar-logic";

type Appointment = Tables<"appointments">;

function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

export function Calendar({
  client,
  organizationId,
  userId,
}: {
  client: AuthClient;
  organizationId: string;
  userId: string;
}) {
  const cache = useQueryClient();
  const [view, setView] = useState<View>(() =>
    window.matchMedia("(max-width: 767px)").matches ? "dia" : "semana",
  );
  const [anchor, setAnchor] = useState(today);
  const [editing, setEditing] = useState<Appointment | "nuevo" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const days = visibleDays(view, anchor);
  const from = toInstant(days[0] ?? anchor, "00:00");
  const to = toInstant(days.at(-1) ?? anchor, "23:59");
  const queryKey = ["appointments", organizationId, from, to];

  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("appointments")
        .select("*")
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .gte("starts_at", from)
        .lte("starts_at", to)
        .order("starts_at")
        .abortSignal(signal);
      if (error) throw error;
      const ids = [...new Set(data.map((entry) => entry.patient_id))];
      const patients = ids.length
        ? await client
            .from("patients")
            .select("id, first_name, last_name")
            .in("id", ids)
            .abortSignal(signal)
        : { data: [], error: null };
      if (patients.error) throw patients.error;
      return {
        appointments: data,
        names: new Map(
          patients.data.map((entry) => [
            entry.id,
            `${entry.first_name} ${entry.last_name}`,
          ]),
        ),
      };
    },
  });

  const professionals = useQuery({
    queryKey: ["professionals", organizationId],
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("organization_members")
        .select(
          "user_id, profiles!organization_members_user_id_fkey!inner(full_name)",
        )
        .eq("organization_id", organizationId)
        .in("role", ["admin", "nutricionista"])
        .is("archived_at", null)
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });

  const defaultMinutes = useQuery({
    queryKey: ["organization-minutes", organizationId],
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("organizations")
        .select("default_appointment_minutes")
        .eq("id", organizationId)
        .abortSignal(signal)
        .single();
      if (error) throw error;
      return data.default_appointment_minutes;
    },
  });
  const refresh = () => cache.invalidateQueries({ queryKey: ["appointments"] });
  const appointments = query.data?.appointments ?? [];
  const names = query.data?.names ?? new Map<string, string>();

  async function setStatus(entry: Appointment, status: string) {
    setMessage(undefined);
    if (
      status === "cancelado" &&
      !window.confirm("¿Cancelar este turno? El horario queda libre.")
    )
      return;
    const { data, error } = await client
      .from("appointments")
      .update({ status })
      .eq("id", entry.id)
      .select("id");
    if (error || !data.length) {
      setMessage({ ok: false, text: "No pudimos actualizar el turno." });
      return;
    }
    await refresh();
  }

  async function copyConfirmation(entry: Appointment) {
    try {
      await navigator.clipboard.writeText(confirmationText(entry.starts_at));
      setMessage({
        ok: true,
        text: "Texto copiado. Pegalo donde quieras enviarlo.",
      });
    } catch {
      setMessage({ ok: false, text: "No pudimos copiar el texto." });
    }
  }

  const byDay = (day: string) =>
    appointments.filter((entry) => partsOf(entry.starts_at).date === day);

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-h2 font-bold">Agenda</h2>
          <Button onClick={() => setEditing("nuevo")}>Nuevo turno</Button>
          <Select
            label="Vista"
            value={view}
            onChange={(event) => setView(event.target.value as View)}
          >
            <option value="dia">Día</option>
            <option value="semana">Semana</option>
            <option value="mes">Mes</option>
          </Select>
          <Button
            variant="secondary"
            onClick={() => setAnchor(shift(view, anchor, -1))}
          >
            Anterior
          </Button>
          <Button variant="secondary" onClick={() => setAnchor(today())}>
            Hoy
          </Button>
          <Button
            variant="secondary"
            onClick={() => setAnchor(shift(view, anchor, 1))}
          >
            Siguiente
          </Button>
        </div>
        <p className="text-small text-nf-gris-texto">
          {view === "dia"
            ? formatDate(anchor)
            : `${formatDate(days[0] ?? anchor)} al ${formatDate(days.at(-1) ?? anchor)}`}
        </p>
        {message && (
          <p role={message.ok ? "status" : "alert"}>{message.text}</p>
        )}
        {query.isPending && <p role="status">Cargando turnos…</p>}
        {query.isError && <p role="alert">No pudimos cargar la agenda.</p>}
      </Card>

      {query.data && view === "mes" && (
        <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Mes">
          {days.map((day) => {
            const count = byDay(day).length;
            return (
              <button
                key={day}
                type="button"
                className="min-h-touch rounded-control border border-nf-linea p-2 text-left"
                aria-label={`${formatDate(day)}: ${count} turnos`}
                onClick={() => {
                  setAnchor(day);
                  setView("dia");
                }}
              >
                <span className="font-bold">{Number(day.slice(8))}</span>
                {count > 0 && (
                  <span className="block text-small">{count} turnos</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {query.data && view !== "mes" && (
        <>
          {appointments.length === 0 && (
            <Card>
              <EmptyState title="No hay turnos en esta semana. Hacé clic en un horario libre para agendar." />
            </Card>
          )}
          {days.map((day) => (
            <Card key={day} className="space-y-2">
              <h3 className="font-bold">{formatDate(day)}</h3>
              {byDay(day).length === 0 && (
                <p className="text-small text-nf-gris-texto">Sin turnos.</p>
              )}
              <ul className="space-y-3">
                {byDay(day).map((entry) => (
                  <li key={entry.id} className="space-y-1">
                    <p>
                      <strong>
                        {partsOf(entry.starts_at).time} a{" "}
                        {partsOf(entry.ends_at).time} h
                      </strong>{" "}
                      · {names.get(entry.patient_id) ?? "Paciente"} ·{" "}
                      {typeLabels[entry.appointment_type]} ·{" "}
                      <span className="rounded-control bg-nf-sistema px-2 py-1">
                        {statusLabels[entry.status]}
                      </span>
                      {entry.notes ? ` · ${entry.notes}` : ""}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {entry.status === "programado" && (
                        <Button
                          variant="secondary"
                          onClick={() => void setStatus(entry, "confirmado")}
                        >
                          Confirmar
                        </Button>
                      )}
                      {(entry.status === "programado" ||
                        entry.status === "confirmado") && (
                        <>
                          <Button
                            variant="secondary"
                            onClick={() => setEditing(entry)}
                          >
                            Reprogramar
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => void setStatus(entry, "realizado")}
                          >
                            Marcar realizado
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => void setStatus(entry, "ausente")}
                          >
                            Marcar ausente
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => void setStatus(entry, "cancelado")}
                          >
                            Cancelar
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => void copyConfirmation(entry)}
                          >
                            Copiar confirmación
                          </Button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </>
      )}

      {editing && (
        <AppointmentDialog
          key={editing === "nuevo" ? "nuevo" : editing.id}
          client={client}
          organizationId={organizationId}
          userId={userId}
          entry={editing === "nuevo" ? null : editing}
          day={anchor}
          defaultMinutes={defaultMinutes.data ?? 45}
          professionals={professionals.data ?? []}
          patientName={
            editing === "nuevo" ? "" : (names.get(editing.patient_id) ?? "")
          }
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await refresh();
          }}
        />
      )}
    </div>
  );
}

function AppointmentDialog({
  client,
  organizationId,
  userId,
  entry,
  day,
  defaultMinutes,
  professionals,
  patientName,
  onClose,
  onSaved,
}: {
  client: AuthClient;
  organizationId: string;
  userId: string;
  entry: Appointment | null;
  day: string;
  defaultMinutes: number;
  professionals: { user_id: string; profiles: { full_name: string } }[];
  patientName: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const start = entry ? partsOf(entry.starts_at) : { date: day, time: "10:00" };
  const end = entry
    ? partsOf(entry.ends_at)
    : { date: day, time: addMinutes("10:00", defaultMinutes) };
  const [error, setError] = useState<string>();
  const [search, setSearch] = useState(patientName);
  const [patientId, setPatientId] = useState(entry?.patient_id ?? "");

  const matches = useQuery({
    queryKey: ["appointment-patients", organizationId, search],
    enabled: !entry && search.trim().length >= 2,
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

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    const form = new FormData(event.currentTarget);
    const date = String(form.get("date"));
    const startsAt = toInstant(date, String(form.get("start")));
    const endsAt = toInstant(date, String(form.get("end")));
    if (endsAt <= startsAt) {
      setError("La hora de fin tiene que ser posterior al inicio.");
      return;
    }
    if (!patientId) {
      setError("Elegí un paciente.");
      return;
    }
    const professionalId = String(form.get("professional"));
    const content = {
      professional_id: professionalId,
      starts_at: startsAt,
      ends_at: endsAt,
      appointment_type: String(form.get("type")),
      notes: String(form.get("notes") ?? "").trim() || null,
    };
    const result = entry
      ? await client.from("appointments").update(content).eq("id", entry.id)
      : await client.from("appointments").insert({
          ...content,
          organization_id: organizationId,
          patient_id: patientId,
        });
    if (result.error) {
      if (result.error.code === "23P01") {
        const clash = await client
          .from("appointments")
          .select("starts_at, ends_at")
          .eq("professional_id", professionalId)
          .neq("status", "cancelado")
          .is("archived_at", null)
          .lt("starts_at", endsAt)
          .gt("ends_at", startsAt)
          .limit(1);
        const other = clash.data?.[0];
        setError(
          other
            ? overlapMessage(other.starts_at, other.ends_at)
            : "Ese horario se superpone con otro turno. Elegí otro horario.",
        );
      } else setError("No pudimos guardar el turno. Probá de nuevo.");
      return;
    }
    await onSaved();
  }

  return (
    <Dialog
      title={entry ? "Reprogramar turno" : "Nuevo turno"}
      open
      onClose={onClose}
    >
      <form className="space-y-3" onSubmit={(event) => void submit(event)}>
        {entry ? (
          <p>Paciente: {patientName}</p>
        ) : (
          <div className="space-y-2">
            <Input
              label="Paciente (buscá por nombre o apellido)"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPatientId("");
              }}
            />
            <ul className="space-y-1">
              {matches.data?.map((patient) => (
                <li key={patient.id}>
                  <Button
                    variant="secondary"
                    aria-pressed={patientId === patient.id}
                    onClick={() => {
                      setPatientId(patient.id);
                      setSearch(`${patient.first_name} ${patient.last_name}`);
                    }}
                  >
                    {patient.first_name} {patient.last_name}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <Select
          label="Profesional"
          name="professional"
          defaultValue={entry?.professional_id ?? userId}
        >
          {professionals.map((member) => (
            <option key={member.user_id} value={member.user_id}>
              {member.profiles.full_name}
            </option>
          ))}
        </Select>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Fecha"
            name="date"
            type="date"
            defaultValue={start.date}
            required
          />
          <Input
            label="Inicio"
            name="start"
            type="time"
            defaultValue={start.time}
            required
          />
          <Input
            label="Fin"
            name="end"
            type="time"
            defaultValue={end.time}
            required
          />
        </div>
        <Select
          label="Tipo"
          name="type"
          defaultValue={entry?.appointment_type ?? "control"}
        >
          {Object.entries(typeLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Input
          label="Notas administrativas (no cargues datos clínicos)"
          name="notes"
          maxLength={1000}
          defaultValue={entry?.notes ?? ""}
        />
        {error && <p role="alert">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit">
            {entry ? "Guardar cambios" : "Agendar turno"}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
