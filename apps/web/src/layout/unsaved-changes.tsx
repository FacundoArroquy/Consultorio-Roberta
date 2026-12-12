import { Button, Dialog } from "@nutrifree/ui";
import { useCallback, useState } from "react";
import { useBeforeUnload, useBlocker } from "react-router";

export function useUnsavedChanges(dirty: boolean, canLeave?: () => boolean) {
  const shouldBlock = useCallback(
    () => dirty && !canLeave?.(),
    [dirty, canLeave],
  );
  const blocker = useBlocker(shouldBlock);
  useBeforeUnload(
    useCallback(
      (event) => {
        if (shouldBlock()) {
          event.preventDefault();
          event.returnValue = "";
        }
      },
      [shouldBlock],
    ),
  );
  return blocker;
}

export function UnsavedChangesDialog({
  blocker,
  onSave,
}: {
  blocker: ReturnType<typeof useUnsavedChanges>;
  onSave?: () => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  function stay() {
    if (saving || blocker.state !== "blocked") return;
    setFailed(false);
    blocker.reset();
  }

  async function save() {
    if (!onSave || blocker.state !== "blocked") return;
    setSaving(true);
    setFailed(false);
    try {
      if (await onSave()) blocker.proceed();
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title="Tenés cambios sin guardar"
      description="¿Qué querés hacer?"
      open={blocker.state === "blocked"}
      onClose={stay}
    >
      {failed && (
        <p role="alert" className="mb-4 text-estado-error">
          No pudimos guardar los cambios.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {onSave && (
          <Button disabled={saving} onClick={() => void save()}>
            {saving ? "Guardando…" : "Guardar y salir"}
          </Button>
        )}
        <Button
          variant="secondary"
          disabled={saving}
          onClick={() => {
            setFailed(false);
            blocker.proceed?.();
          }}
        >
          Salir sin guardar
        </Button>
        <Button
          variant="secondary"
          disabled={saving}
          data-initial-focus
          onClick={stay}
        >
          Seguir editando
        </Button>
      </div>
    </Dialog>
  );
}
