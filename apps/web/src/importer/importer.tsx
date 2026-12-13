import { Button, Card, Select } from "@nutrifree/ui";
import { parseLegacyExport } from "@nutrifree/validation";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import { buildImportPlan } from "./import-plan";
import type { ImportPlan } from "./import-plan";

type Result = {
  patients: number;
  consultations: number;
  appointments: number;
  failed: string[];
};

const chunk = <T,>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, index * size + size),
  );

export function ImporterSection({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const [plan, setPlan] = useState<ImportPlan>();
  const [professionalId, setProfessionalId] = useState("");
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>();

  const professionals = useQuery({
    queryKey: ["import-professionals", organizationId],
    queryFn: async () => {
      const { data, error } = await client
        .from("organization_members")
        .select(
          "user_id, profiles!organization_members_user_id_fkey!inner(full_name)",
        )
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .in("role", ["admin", "nutricionista"]);
      if (error) throw error;
      return data
        .map((entry) => ({ id: entry.user_id, name: entry.profiles.full_name }))
        .sort((left, right) => left.name.localeCompare(right.name, "es-AR"));
    },
  });

  async function readFile(file: File | undefined) {
    setResult(undefined);
    setPlan(undefined);
    setMessage(undefined);
    if (!file) return;
    const parsed = parseLegacyExport(await file.text());
    if (!parsed.ok) {
      setMessage(parsed.message);
      return;
    }
    setPlan(await buildImportPlan(parsed.data, organizationId));
  }

  async function run() {
    if (!plan || !professionalId) return;
    setBusy(true);
    setMessage(undefined);
    const outcome: Result = {
      patients: 0,
      consultations: 0,
      appointments: 0,
      failed: [],
    };
    try {
      const ready = plan.patients.filter((patient) => !patient.blocked);
      // Los ids son deterministas: lo que ya se importó se omite y el proceso se puede repetir.
      const known = new Set<string>();
      for (const ids of chunk(
        ready.map((patient) => patient.id),
        100,
      )) {
        const { data, error } = await client
          .from("patients")
          .select("id")
          .in("id", ids);
        if (error) throw error;
        for (const row of data) known.add(row.id);
      }
      for (const patient of ready) {
        const label = `${patient.last_name}, ${patient.first_name}`;
        if (!known.has(patient.id)) {
          const { error } = await client.from("patients").insert({
            id: patient.id,
            organization_id: organizationId,
            first_name: patient.first_name,
            last_name: patient.last_name,
            birth_date: patient.birth_date ?? "",
            phone: patient.phone,
            responsible_professional_id: professionalId,
            status: "activo",
          });
          if (error) {
            outcome.failed.push(`${label}: no se pudo crear el paciente.`);
            continue;
          }
          outcome.patients += 1;
        }
        for (const consultation of patient.consultations) {
          const { error } = await client.rpc("guardar_consulta", {
            p_id: consultation.id,
            p_organization_id: organizationId,
            p_patient_id: patient.id,
            p_content: consultation.content,
            p_measurements: consultation.measurements ?? (null as never),
          });
          if (error)
            outcome.failed.push(`${label}: no se pudo guardar una consulta.`);
          else outcome.consultations += 1;
        }
        if (patient.appointments.length) {
          const { data, error: lookup } = await client
            .from("appointments")
            .select("id")
            .in(
              "id",
              patient.appointments.map((entry) => entry.id),
            );
          if (lookup) {
            outcome.failed.push(`${label}: no se pudieron revisar los turnos.`);
            continue;
          }
          const existing = new Set(data.map((row) => row.id));
          for (const entry of patient.appointments.filter(
            (item) => !existing.has(item.id),
          )) {
            const { error } = await client.from("appointments").insert({
              id: entry.id,
              organization_id: organizationId,
              patient_id: patient.id,
              professional_id: professionalId,
              starts_at: entry.starts_at,
              ends_at: entry.ends_at,
              appointment_type: "otro",
              status: entry.status,
              notes: entry.notes,
            });
            if (error)
              outcome.failed.push(
                `${label}: un turno no se pudo guardar (¿se superpone con otro?).`,
              );
            else outcome.appointments += 1;
          }
        }
      }
    } catch {
      outcome.failed.push(
        "Se cortó la importación. Podés volver a correrla: lo ya importado se omite.",
      );
    }
    setResult(outcome);
    setBusy(false);
  }

  const blocked = plan?.patients.filter((patient) => patient.blocked) ?? [];
  const ready = plan ? plan.patients.length - blocked.length : 0;

  return (
    <Card>
      <h3 className="text-h3 font-bold">Importar datos del prototipo</h3>
      <p className="mt-1 text-small text-nf-gris-texto">
        Subí el archivo que generó la página de exportación. Primero se muestra
        una vista previa y no se guarda nada hasta que confirmes. El archivo
        tiene datos reales: no lo subas a ningún otro lado.
      </p>
      <input
        type="file"
        accept="application/json,.json"
        aria-label="Archivo de exportación"
        className="mt-3 block text-small"
        onChange={(event) => void readFile(event.target.files?.[0])}
      />
      {message && (
        <p role="alert" className="mt-3 text-small text-nf-error">
          {message}
        </p>
      )}

      {plan && (
        <div className="mt-4 space-y-3">
          <ul className="list-inside list-disc text-small">
            <li>
              {ready} pacientes listos para importar
              {blocked.length ? ` y ${blocked.length} bloqueados` : ""}.
            </li>
            <li>
              {plan.patients.reduce(
                (sum, patient) => sum + patient.consultations.length,
                0,
              )}{" "}
              consultas y{" "}
              {plan.patients.reduce(
                (sum, patient) => sum + patient.appointments.length,
                0,
              )}{" "}
              turnos.
            </li>
            {plan.excludedDemo > 0 && (
              <li>{plan.excludedDemo} paciente de demostración excluido.</li>
            )}
            {plan.discardedEmptyRows > 0 && (
              <li>
                {plan.discardedEmptyRows} filas de evolución vacías descartadas.
              </li>
            )}
          </ul>
          <div className="rounded-md bg-nf-gris-claro p-3 text-small">
            <p className="font-bold">
              Todavía no se importa (queda en el archivo)
            </p>
            <ul className="list-inside list-disc">
              {plan.notMigrated.studyFiles > 0 && (
                <li>{plan.notMigrated.studyFiles} archivos de estudios.</li>
              )}
              {plan.notMigrated.plans > 0 && (
                <li>{plan.notMigrated.plans} planes entregados.</li>
              )}
              {plan.notMigrated.bioimpedanceRows > 0 && (
                <li>
                  {plan.notMigrated.bioimpedanceRows} consultas con datos de
                  bioimpedancia (falta definir el equipo).
                </li>
              )}
              {plan.notMigrated.sexValues > 0 && (
                <li>El sexo de {plan.notMigrated.sexValues} pacientes.</li>
              )}
            </ul>
            <p className="mt-1">
              Las consultas entran como borrador para que la profesional las
              revise.
            </p>
          </div>
          {plan.issues.map((issue, index) => (
            <p key={index} className="text-small text-nf-gris-texto">
              ⚠ {issue.message}
            </p>
          ))}
          <details>
            <summary className="cursor-pointer text-small font-bold">
              Revisar pacientes con avisos
            </summary>
            <ul className="mt-2 space-y-2 text-small">
              {plan.patients
                .filter((patient) => patient.issues.length)
                .map((patient) => (
                  <li key={patient.id}>
                    <b>
                      {patient.last_name || "—"}, {patient.first_name || "—"}
                    </b>
                    {patient.blocked ? " (bloqueado)" : ""}
                    <ul className="list-inside list-disc text-nf-gris-texto">
                      {patient.issues.map((issue, index) => (
                        <li key={index}>
                          {issue.level === "error" ? "Falta: " : ""}
                          {issue.message}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
            </ul>
          </details>
          {professionals.data && (
            <Select
              label="Profesional responsable de los pacientes y turnos importados"
              value={professionalId}
              onChange={(event) => setProfessionalId(event.target.value)}
            >
              <option value="">Elegí una profesional</option>
              {professionals.data.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </Select>
          )}
          <Button
            type="button"
            disabled={busy || !professionalId || !ready}
            onClick={() => void run()}
          >
            {busy ? "Importando…" : `Importar ${ready} pacientes`}
          </Button>
        </div>
      )}

      {result && (
        <div role="status" className="mt-4 text-small">
          <p className="font-bold">Importación terminada</p>
          <p>
            {result.patients} pacientes nuevos, {result.consultations} consultas
            y {result.appointments} turnos guardados.
          </p>
          {result.failed.length > 0 && (
            <ul className="mt-2 list-inside list-disc text-nf-error">
              {result.failed.map((entry, index) => (
                <li key={index}>{entry}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
