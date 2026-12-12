import { Button, Dialog, Input, Select, formatDate } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { AuthClient } from "../auth/client";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "./clinical-text-form";

const correctable = [
  ["reason", "Motivo"],
  ["clinical_evolution", "Evolución clínica"],
  ["symptoms", "Síntomas"],
  ["adherence", "Adherencia"],
  ["difficulties", "Dificultades"],
  ["changes", "Cambios"],
  ["indications", "Indicaciones"],
  ["observations", "Observaciones"],
  ["weight_kg", "Peso (kg)"],
  ["height_cm", "Talla (cm)"],
  ["waist_cm", "Cintura (cm)"],
  ["hip_cm", "Cadera (cm)"],
] as const;

export function ConsultationActions({
  client,
  consultation,
  body,
}: {
  client: AuthClient;
  consultation: Tables<"consultations">;
  body?: Tables<"body_measurements">;
}) {
  const { id, organization_id, patient_id } = consultation;
  const cache = useQueryClient();
  const refresh = () =>
    cache.invalidateQueries({
      queryKey: ["consultations", organization_id, patient_id],
    });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [field, setField] = useState<(typeof correctable)[number][0]>("reason");
  const [message, setMessage] = useState("");
  const isMeasurement = [
    "weight_kg",
    "height_cm",
    "waist_cm",
    "hip_cm",
  ].includes(field);
  const target = isMeasurement ? body : consultation;
  const rawValue =
    target && field in target
      ? String((target as Record<string, unknown>)[field] ?? "")
      : "";
  const current = isMeasurement ? rawValue.replace(".", ",") : rawValue;
  const fields = body ? correctable : correctable.slice(0, 8);

  return (
    <div className="space-y-3">
      {consultation.status === "borrador" ? (
        <Button
          variant="secondary"
          onClick={() => {
            setFailure(false);
            setConfirm(true);
          }}
        >
          Finalizar consulta
        </Button>
      ) : (
        <Button
          variant="secondary"
          onClick={() => setCorrecting((open) => !open)}
        >
          Corregir consulta
        </Button>
      )}
      {message && <p role="status">{message}</p>}
      <Dialog
        title="Finalizar consulta"
        description="La consulta quedará cerrada. Para corregirla después vas a tener que indicar el motivo."
        open={confirm && consultation.status === "borrador"}
        onClose={() => {
          if (!busy) setConfirm(false);
        }}
      >
        {failure && <p role="alert">No pudimos finalizar la consulta.</p>}
        <Button
          disabled={busy}
          onClick={async () => {
            setFailure(false);
            setBusy(true);
            try {
              const { error } = await client.rpc("finalizar_consulta", {
                p_consultation_id: id,
              });
              if (error) throw error;
              setConfirm(false);
              await refresh();
              setMessage("Consulta finalizada.");
            } catch {
              setFailure(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          Confirmar finalización
        </Button>
      </Dialog>
      {correcting && target && (
        <ClinicalTextForm
          label="Guardar corrección"
          save={async (form) => {
            const reason = optionalText(form, "correction_reason");
            const input = optionalText(form, "corrected_value");
            if (!reason || reason.length < 10)
              throw new FormValidationError(
                "Ingresá un motivo de al menos 10 caracteres.",
              );
            if (isMeasurement && input && !/^\d+(?:[.,]\d+)?$/.test(input))
              throw new FormValidationError("Ingresá una medición válida.");
            const value = isMeasurement
              ? (input?.replace(",", ".") ?? null)
              : input;
            const { error } = await client.rpc("corregir_registro", {
              p_table: isMeasurement ? "body_measurements" : "consultations",
              p_record_id: target.id,
              p_changes: { [field]: value },
              p_reason: reason,
            });
            if (error) throw error;
            await refresh();
            setCorrecting(false);
            setMessage("Corrección guardada. Quedó registrado el motivo.");
          }}
        >
          <Select
            label="Campo a corregir"
            value={field}
            onChange={(event) => setField(event.target.value as typeof field)}
          >
            {fields.map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </Select>
          <ClinicalText
            key={field}
            name="corrected_value"
            label="Nuevo valor"
            value={current}
          />
          <ClinicalText
            name="correction_reason"
            label="Motivo de la corrección"
          />
        </ClinicalTextForm>
      )}
      <ConsultationFiles key={id} client={client} consultationId={id} />
    </div>
  );
}

function ConsultationFiles({
  client,
  consultationId,
}: {
  client: AuthClient;
  consultationId: string;
}) {
  const cache = useQueryClient();
  const queryKey = ["consultation-files", consultationId];
  const [feedback, setFeedback] = useState("");
  const pending = useRef<{ file: File; id: string; title: string }>(undefined);
  const documents = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("documents")
        .select("id,title,document_date,storage_path")
        .eq("consultation_id", consultationId)
        .is("archived_at", null)
        .not("confirmed_at", "is", null)
        .order("created_at", { ascending: false })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const bucket = client.storage.from("patient-files");

  return (
    <details className="space-y-3 rounded-control border border-nf-linea p-3">
      <summary className="cursor-pointer font-bold">
        Adjuntos de consulta
      </summary>
      {documents.isError && <p role="alert">No pudimos cargar los adjuntos.</p>}
      <ul>
        {documents.data?.map((file) => (
          <li key={file.id} className="flex flex-wrap items-center gap-2">
            <span>
              {file.title} · {formatDate(file.document_date)}
            </span>
            <Button
              variant="secondary"
              onClick={async () => {
                setFeedback("");
                const filename =
                  file.storage_path.split("/").at(-1) ?? "adjunto";
                const { data, error } = await bucket.createSignedUrl(
                  file.storage_path,
                  60,
                  { download: filename },
                );
                if (error) {
                  setFeedback("No pudimos descargar el adjunto.");
                  return;
                }
                const link = document.createElement("a");
                link.href = data.signedUrl;
                link.rel = "noopener";
                link.click();
              }}
            >
              Descargar
            </Button>
          </li>
        ))}
      </ul>
      {feedback && <p role="alert">{feedback}</p>}
      <ClinicalTextForm
        label="Adjuntar documento"
        resetOnSave
        save={async (form) => {
          const file = form.get("file");
          const title = optionalText(form, "title");
          if (
            !title ||
            !(file instanceof File) ||
            file.size < 1 ||
            file.size > 10485760 ||
            !["application/pdf", "image/jpeg", "image/png"].includes(file.type)
          )
            throw new FormValidationError(
              "Ingresá el título y elegí un PDF, JPG o PNG de hasta 10 MB.",
            );
          if (pending.current?.file !== file || pending.current.title !== title)
            pending.current = { file, id: crypto.randomUUID(), title };
          const id = pending.current.id;
          const registration = await client.rpc("registrar_adjunto_consulta", {
            p_id: id,
            p_consultation_id: consultationId,
            p_title: title,
            p_mime: file.type,
            p_size: file.size,
          });
          if (registration.error) throw registration.error;
          const upload = await bucket.upload(registration.data, file, {
            contentType: file.type,
            upsert: false,
          });
          const confirmation = await client.rpc("confirmar_adjunto_consulta", {
            p_document_id: id,
          });
          if (confirmation.error) throw upload.error ?? confirmation.error;
          pending.current = undefined;
          await cache.invalidateQueries({ queryKey });
        }}
      >
        <Input label="Título del adjunto" name="title" required />
        <Input
          label="Archivo"
          name="file"
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          required
        />
      </ClinicalTextForm>
    </details>
  );
}
