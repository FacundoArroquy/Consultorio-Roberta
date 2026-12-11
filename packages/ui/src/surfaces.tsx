import { useEffect, useId, useRef } from "react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "./controls";

export function Card({ className = "", ...props }: ComponentProps<"section">) {
  return <section {...props} className={`nf-card ${className}`} />;
}

export function EmptyState({
  title,
  children,
  icon,
  action,
}: {
  title: string;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="space-y-3">
      {icon && (
        <div
          className="inline-flex rounded-control bg-nf-sistema p-3"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <h2 className="text-h2 font-bold">{title}</h2>
      {children && <p className="text-nf-gris-texto">{children}</p>}
      {action}
    </div>
  );
}

export function Dialog({
  title,
  description,
  open,
  onClose,
  fullscreen = false,
  children,
}: {
  title: string;
  description?: string;
  open: boolean;
  onClose: () => void;
  fullscreen?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial-focus]")?.focus();

    return () => {
      dialog.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={`nf-dialog ${fullscreen ? "nf-dialog-fullscreen" : ""}`}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {open && (
        <>
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id={titleId} className="text-h2 font-bold">
              {title}
            </h2>
            <Button variant="secondary" onClick={onClose}>
              Cerrar
            </Button>
          </div>
          {description && (
            <p id={descriptionId} className="mb-4 text-nf-gris-texto">
              {description}
            </p>
          )}
          {children}
        </>
      )}
    </dialog>
  );
}

type ToastMessage = {
  text: string;
  kind: "success" | "error";
  action?: { label: string; run: () => void };
};

export function Toast({
  message,
  onDismiss,
}: {
  message: ToastMessage;
  onDismiss: () => void;
}) {
  const { kind, text, action } = message;
  const timeout = kind === "error" ? null : action ? 10_000 : 5_000;

  useEffect(() => {
    if (timeout === null) return;
    const timer = window.setTimeout(onDismiss, timeout);
    return () => window.clearTimeout(timer);
  }, [onDismiss, timeout, text]);

  return (
    <div className="fixed inset-x-4 bottom-4 z-20 mx-auto w-auto max-w-md sm:right-6 sm:left-auto">
      <Card className="space-y-2 shadow-lg">
        <p
          role={kind === "error" ? "alert" : "status"}
          className={
            kind === "error" ? "text-estado-error" : "text-estado-exito"
          }
        >
          <span aria-hidden="true">{kind === "error" ? "! " : "✓ "}</span>
          {text}
        </p>
        <div className="flex flex-wrap gap-2">
          {action && (
            <Button
              onClick={() => {
                action.run();
                onDismiss();
              }}
            >
              {action.label}
            </Button>
          )}
          <Button variant="secondary" onClick={onDismiss}>
            Cerrar
          </Button>
        </div>
      </Card>
    </div>
  );
}
