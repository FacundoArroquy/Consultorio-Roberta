import { Button } from "@nutrifree/ui";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import { historyFileName } from "./audit-logic";

export function ExportHistoryButton({
  client,
  patientId,
}: {
  client: AuthClient;
  patientId: string;
}) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");

  async function run() {
    if (
      !window.confirm(
        "Se descarga la historia clínica completa de este paciente y queda registrada en la auditoría. Guardala en un lugar privado. ¿Continuar?",
      )
    )
      return;
    setState("busy");
    const { data, error } = await client.rpc("exportar_historia_clinica", {
      p_patient_id: patientId,
    });
    if (error) {
      setState("error");
      return;
    }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = historyFileName(patientId);
    link.click();
    URL.revokeObjectURL(url);
    setState("idle");
  }

  return (
    <div>
      <Button
        type="button"
        variant="secondary"
        disabled={state === "busy"}
        onClick={() => void run()}
      >
        {state === "busy" ? "Exportando…" : "Exportar historia clínica"}
      </Button>
      {state === "error" && (
        <p role="alert" className="mt-1 text-small text-nf-error">
          No pudimos exportar. Revisá que el paciente esté asignado a tu
          usuario.
        </p>
      )}
    </div>
  );
}
