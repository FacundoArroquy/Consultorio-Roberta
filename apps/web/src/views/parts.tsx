import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "react-router";

export function ViewHead({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      <div
        className="row-actions"
        style={{ marginTop: 0, alignItems: "center" }}
      >
        {children}
        <Link className="back" to="/inicio">
          ← Inicio
        </Link>
      </div>
    </div>
  );
}

export function Field({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`field ${className}`}>
      <span style={{ fontSize: 12, color: "var(--ink-soft)" }}>{label}</span>
      {children}
    </label>
  );
}

export function Loaded<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  return (
    <section className="view">
      {query.isError ? (
        <p role="alert">
          No pudimos cargar los datos.{" "}
          <button type="button" onClick={() => void query.refetch()}>
            Reintentar
          </button>
        </p>
      ) : (
        <p role="status">Cargando…</p>
      )}
    </section>
  );
}
