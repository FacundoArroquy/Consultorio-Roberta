import { useId } from "react";
import type { ComponentProps, ReactNode } from "react";

export function Button({
  variant = "primary",
  type = "button",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: "primary" | "secondary" }) {
  return (
    <button
      {...props}
      type={type}
      className={`nf-button nf-button-${variant} ${className}`}
    />
  );
}

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
};

export function Input({
  id: providedId,
  label,
  hint,
  error,
  trailing,
  className = "",
  ...props
}: ComponentProps<"input"> & FieldProps & { trailing?: ReactNode }) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const description = [props["aria-describedby"], hint ? `${id}-hint` : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div>
      <label className="block" htmlFor={id}>
        {label}
        {props.required && (
          <span className="text-small text-nf-gris-texto"> (obligatorio)</span>
        )}
      </label>
      <div className="flex items-end gap-2">
        <input
          {...props}
          id={id}
          className={`nf-field ${className}`}
          aria-describedby={description || undefined}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-errormessage={error ? `${id}-error` : props["aria-errormessage"]}
        />
        {trailing}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-small text-nf-gris-texto">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-small text-estado-error">
          <span aria-hidden="true">! </span>
          {error}
        </p>
      )}
    </div>
  );
}

export function Select({
  label,
  id: providedId,
  className = "",
  ...props
}: ComponentProps<"select"> & { label: string }) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  return (
    <div className={className}>
      <label className="block text-small" htmlFor={id}>
        {label}
      </label>
      <select {...props} id={id} className="nf-field" />
    </div>
  );
}

export function LogoPlaceholder({ compact = false }: { compact?: boolean }) {
  return (
    <span className={compact ? "text-h1 font-bold" : "text-display font-bold"}>
      NutriFree
    </span>
  );
}
