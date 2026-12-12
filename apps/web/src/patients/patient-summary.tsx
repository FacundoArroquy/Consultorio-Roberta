import {
  ageOnDate,
  Card,
  EmptyState,
  formatDate,
  toLocalDate,
  Toast,
} from "@nutrifree/ui";
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import type { AuthClient } from "../auth/client";

type Patient = { first_name: string; last_name: string; birth_date: string };
type LoadState =
  | { kind: "loading" | "missing" | "error" }
  | { kind: "ready"; patient: Patient };

export function PatientSummary({
  client,
  organizationId,
  inContext = false,
}: {
  client: AuthClient;
  organizationId: string;
  inContext?: boolean;
}) {
  const { patientId } = useParams();
  const state: unknown = useLocation().state;
  const [toast, setToast] = useState(() => {
    if (!state || typeof state !== "object") return "";
    if ("created" in state && state.created === true) return "Paciente creado.";
    if ("updated" in state && state.updated === true)
      return "Datos actualizados.";
    return "";
  });
  const [result, setResult] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    if (!patientId) return;
    const controller = new AbortController();
    void (async () => {
      const { data, error } = await client
        .from("patients")
        .select("first_name, last_name, birth_date")
        .eq("organization_id", organizationId)
        .eq("id", patientId)
        .abortSignal(controller.signal)
        .maybeSingle();
      if (controller.signal.aborted) return;
      if (error?.code === "22P02") setResult({ kind: "missing" });
      else if (error) setResult({ kind: "error" });
      else
        setResult(
          data ? { kind: "ready", patient: data } : { kind: "missing" },
        );
    })().catch(() => {
      if (!controller.signal.aborted) setResult({ kind: "error" });
    });
    return () => controller.abort();
  }, [client, organizationId, patientId]);

  if (result.kind === "loading") return <p role="status">Cargando paciente…</p>;
  if (result.kind !== "ready") {
    return (
      <Card>
        <EmptyState
          title={
            result.kind === "missing"
              ? "No encontramos este paciente"
              : "No se pudo cargar el paciente"
          }
          action={<Link to="/pacientes">Volver a Pacientes</Link>}
        />
      </Card>
    );
  }

  const { patient } = result;
  const age = ageOnDate(patient.birth_date, toLocalDate(new Date()) ?? "");
  return (
    <>
      <Card className="space-y-3">
        {!inContext && (
          <h2 className="text-h2 font-bold">
            {patient.first_name} {patient.last_name}
          </h2>
        )}
        <dl>
          <dt className="font-bold">Fecha de nacimiento</dt>
          <dd>{formatDate(patient.birth_date)}</dd>
          {!inContext && (
            <>
              <dt className="mt-2 font-bold">Edad</dt>
              <dd>
                {age === null ? "—" : `${age} ${age === 1 ? "año" : "años"}`}
              </dd>
            </>
          )}
        </dl>
        <Link
          to="/pacientes"
          className="inline-flex min-h-touch items-center font-bold"
        >
          Volver a Pacientes
        </Link>
      </Card>
      {toast && (
        <Toast
          message={{ kind: "success", text: toast }}
          onDismiss={() => setToast("")}
        />
      )}
    </>
  );
}
