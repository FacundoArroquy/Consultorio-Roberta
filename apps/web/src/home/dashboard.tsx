import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  formatDate,
} from "@nutrifree/ui";
import { patientStatuses } from "@nutrifree/validation";
import { useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import type { AuthClient } from "../auth/client";
import {
  addDays,
  partsOf,
  statusLabels,
  toInstant,
  typeLabels,
} from "../calendar/calendar-logic";
import { countBy, periodRange } from "./dashboard-logic";
import type { Period } from "./dashboard-logic";

function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
}

function Block<T>({
  title,
  query,
  children,
}: {
  title: string;
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}) {
  return (
    <Card className="space-y-2">
      <h3 className="font-bold">{title}</h3>
      {query.isPending && <p role="status">Cargando…</p>}
      {query.isError && (
        <p role="alert">
          No pudimos cargar esta información.{" "}
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Reintentar
          </Button>
        </p>
      )}
      {query.data !== undefined && children(query.data)}
    </Card>
  );
}

function Counter({
  label,
  value,
  to,
}: {
  label: string;
  value: number;
  to: string;
}) {
  return (
    <Link
      to={to}
      className="block rounded-card border border-nf-linea bg-nf-blanco p-4 no-underline"
    >
      <span className="block text-h2 font-bold text-nf-verde-oscuro">
        {value}
      </span>
      <span className="text-small text-nf-gris-texto">{label}</span>
    </Link>
  );
}

export function Dashboard({
  client,
  organizationId,
  role,
}: {
  client: AuthClient;
  organizationId: string;
  role: "admin" | "nutricionista" | "administrativo";
}) {
  const clinical = role !== "administrativo";
  const now = today();
  const [period, setPeriod] = useState<Period>("mes");
  const [custom, setCustom] = useState({ from: now, to: now });
  const [professional, setProfessional] = useState("");
  const range = periodRange(period, now, custom);
  const fromInstant = toInstant(range.from, "00:00");
  const toInstantEnd = toInstant(addDays(range.to, 1), "00:00");
  const scope = ["dashboard", organizationId];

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

  const agenda = useQuery({
    queryKey: [...scope, "agenda", now, professional],
    queryFn: async ({ signal }) => {
      let request = client
        .from("appointments")
        .select("id, patient_id, starts_at, ends_at, appointment_type, status")
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .in("status", ["programado", "confirmado"])
        .gte("starts_at", toInstant(now, "00:00"))
        .lt("starts_at", toInstant(addDays(now, 8), "00:00"))
        .order("starts_at")
        .limit(30);
      if (professional) request = request.eq("professional_id", professional);
      const { data, error } = await request.abortSignal(signal);
      if (error) throw error;
      const ids = [...new Set(data.map((entry) => entry.patient_id))];
      const patients = ids.length
        ? await client
            .from("patients")
            .select("id, first_name, last_name")
            .in("id", ids)
        : { data: [], error: null };
      if (patients.error) throw patients.error;
      const names = new Map(
        patients.data.map((entry) => [
          entry.id,
          `${entry.first_name} ${entry.last_name}`,
        ]),
      );
      return data.map((entry) => ({
        ...entry,
        name: names.get(entry.patient_id) ?? "Paciente",
      }));
    },
  });

  const patients = useQuery({
    queryKey: [...scope, "patients"],
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("v_patient_list")
        .select("id, first_name, last_name, status, last_consultation_on")
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });

  const newPatients = useQuery({
    queryKey: [...scope, "altas", now],
    queryFn: async ({ signal }) => {
      const { count, error } = await client
        .from("patients")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .gte("created_at", toInstant(`${now.slice(0, 8)}01`, "00:00"))
        .abortSignal(signal);
      if (error) throw error;
      return count ?? 0;
    },
  });

  const consultations = useQuery({
    queryKey: [...scope, "consultas", range.from, range.to],
    enabled: clinical,
    queryFn: async ({ signal }) => {
      const base = () =>
        client
          .from("consultations")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", organizationId)
          .is("archived_at", null);
      const [done, drafts] = await Promise.all([
        base()
          .eq("status", "finalizada")
          .gte("consultation_at", fromInstant)
          .lt("consultation_at", toInstantEnd)
          .abortSignal(signal),
        base().eq("status", "borrador").abortSignal(signal),
      ]);
      if (done.error || drafts.error) throw done.error ?? drafts.error;
      return { done: done.count ?? 0, drafts: drafts.count ?? 0 };
    },
  });

  const pendingPlans = useQuery({
    queryKey: [...scope, "planes"],
    enabled: clinical,
    queryFn: async ({ signal }) => {
      const { count, error } = await client
        .from("nutrition_plan_versions")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .in("status", ["borrador", "pendiente_revision"])
        .abortSignal(signal);
      if (error) throw error;
      return count ?? 0;
    },
  });

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <h2 className="text-h2 font-bold">Resumen</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            label="Período"
            value={period}
            onChange={(event) => setPeriod(event.target.value as Period)}
          >
            <option value="hoy">Hoy</option>
            <option value="semana">Esta semana</option>
            <option value="mes">Este mes</option>
            <option value="rango">Rango</option>
          </Select>
          {period === "rango" && (
            <>
              <Input
                label="Desde"
                type="date"
                value={custom.from}
                onChange={(event) =>
                  setCustom({ ...custom, from: event.target.value })
                }
              />
              <Input
                label="Hasta"
                type="date"
                value={custom.to}
                onChange={(event) =>
                  setCustom({ ...custom, to: event.target.value })
                }
              />
            </>
          )}
          {(professionals.data?.length ?? 0) > 1 && (
            <Select
              label="Profesional (turnos)"
              value={professional}
              onChange={(event) => setProfessional(event.target.value)}
            >
              <option value="">Todos</option>
              {professionals.data?.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.profiles.full_name}
                </option>
              ))}
            </Select>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/pacientes/nuevo"
            className="nf-button nf-button-primary no-underline"
          >
            Nuevo paciente
          </Link>
          <Link
            to="/calendario"
            className="nf-button nf-button-secondary no-underline"
          >
            Nuevo turno
          </Link>
        </div>
      </Card>

      <Block title="Turnos de hoy y próximos" query={agenda}>
        {(rows) => {
          const todays = rows.filter(
            (entry) => partsOf(entry.starts_at).date === now,
          );
          const upcoming = rows.filter(
            (entry) => partsOf(entry.starts_at).date > now,
          );
          const line = (entry: (typeof rows)[number]) => (
            <li key={entry.id}>
              <Link to="/calendario">
                {formatDate(partsOf(entry.starts_at).date)} ·{" "}
                {partsOf(entry.starts_at).time} h · {entry.name} ·{" "}
                {typeLabels[entry.appointment_type]} ·{" "}
                {statusLabels[entry.status]}
              </Link>
            </li>
          );
          return (
            <>
              {todays.length === 0 ? (
                <EmptyState title="No tenés turnos para hoy.">
                  <Link to="/calendario">Agendar turno</Link>
                </EmptyState>
              ) : (
                <ul className="space-y-1">{todays.map(line)}</ul>
              )}
              {upcoming.length > 0 && (
                <>
                  <h4 className="font-bold">Próximos 7 días</h4>
                  <ul className="space-y-1">{upcoming.map(line)}</ul>
                </>
              )}
            </>
          );
        }}
      </Block>

      <Block title="Pacientes" query={patients}>
        {(rows) => {
          if (rows.length === 0)
            return (
              <EmptyState title="Todavía no cargaste pacientes. Empezá por el primero.">
                <Link to="/pacientes/nuevo">Nuevo paciente</Link>
              </EmptyState>
            );
          const counts = countBy(rows, (row) => row.status);
          const recent = clinical
            ? [...rows]
                .filter((row) => row.last_consultation_on)
                .sort((a, b) =>
                  (b.last_consultation_on ?? "").localeCompare(
                    a.last_consultation_on ?? "",
                  ),
                )
                .slice(0, 5)
            : [];
          return (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(patientStatuses)
                  .filter(([key]) => key !== "archivado")
                  .map(([key, label]) => (
                    <Counter
                      key={key}
                      label={`Pacientes ${label.toLowerCase()}`}
                      value={counts.get(key) ?? 0}
                      to="/pacientes"
                    />
                  ))}
                <Counter
                  label="Altas del mes"
                  value={newPatients.data ?? 0}
                  to="/pacientes"
                />
              </div>
              {recent.length > 0 && (
                <>
                  <h4 className="font-bold">Pacientes recientes</h4>
                  <ul className="space-y-1">
                    {recent.map((row) => (
                      <li key={row.id}>
                        <Link to={`/pacientes/${row.id}`}>
                          {row.first_name} {row.last_name}
                        </Link>{" "}
                        · última consulta {formatDate(row.last_consultation_on)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          );
        }}
      </Block>

      {clinical && (
        <Block title="Trabajo pendiente" query={consultations}>
          {(data) => (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Counter
                label="Consultas realizadas en el período"
                value={data.done}
                to="/pacientes"
              />
              <Counter
                label="Consultas en borrador"
                value={data.drafts}
                to="/pacientes"
              />
              <Counter
                label="Planes en borrador o en revisión"
                value={pendingPlans.data ?? 0}
                to="/pacientes"
              />
            </div>
          )}
        </Block>
      )}
    </div>
  );
}
