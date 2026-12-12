import { Button, Card } from "@nutrifree/ui";
import { useState } from "react";
import type { ReactNode } from "react";
import {
  UnsavedChangesDialog,
  useUnsavedChanges,
} from "../layout/unsaved-changes";

export function ClinicalTextForm({
  children,
  save,
  label,
  resetOnSave = false,
}: {
  children: ReactNode;
  save: (values: FormData) => Promise<void>;
  label: string;
  resetOnSave?: boolean;
}) {
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>();
  const blocker = useUnsavedChanges(dirty || busy);
  return (
    <Card>
      <form
        className="space-y-4"
        onChange={() => setDirty(true)}
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          const form = event.currentTarget;
          const values = new FormData(form);
          setBusy(true);
          setFeedback(undefined);
          try {
            await save(values);
            if (resetOnSave) form.reset();
            setDirty(false);
            setFeedback({ text: "Sección guardada.", error: false });
          } catch (error) {
            setFeedback({
              text:
                error instanceof FormValidationError
                  ? error.message
                  : "No pudimos guardar la sección. Tus cambios siguen en pantalla.",
              error: true,
            });
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy} className="space-y-4">
          {children}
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
        <Button type="submit" disabled={busy}>
          {busy ? "Guardando…" : label}
        </Button>
      </form>
      <UnsavedChangesDialog blocker={blocker} />
    </Card>
  );
}

export class FormValidationError extends Error {}

export function ClinicalText({
  name,
  label,
  value,
}: {
  name: string;
  label: string;
  value?: string | null;
}) {
  return (
    <label className="block">
      {label}
      <textarea
        name={name}
        rows={3}
        className="nf-field"
        defaultValue={value ?? ""}
      />
    </label>
  );
}

export function optionalText(form: FormData, key: string): string | null {
  return String(form.get(key) ?? "").trim() || null;
}
