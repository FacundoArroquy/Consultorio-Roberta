import { Card, EmptyState, Select, formatDate } from "@nutrifree/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import { actionLabel, actionLabels, tableLabel } from "./audit-logic";

const PAGE = 100;

export function AuditSection({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const [action, setAction] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const logs = useQuery({
    queryKey: ["audit", organizationId, action, limit],
    queryFn: async () => {
      let query = client
        .from("audit_log_summary")
        .select("*")
        .eq("organization_id", organizationId)
        .order("occurred_at", { ascending: false })
        .limit(limit);
      if (action) query = query.eq("action", action);
      const { data, error } = await query;
      if (error) throw error;
      const actors = [
        ...new Set(data.flatMap((row) => (row.actor_id ? [row.actor_id] : []))),
      ];
      const names = new Map<string, string>();
      if (actors.length) {
        const { data: profiles } = await client
          .from("profiles")
          .select("id, full_name")
          .in("id", actors);
        for (const profile of profiles ?? [])
          names.set(profile.id, profile.full_name);
      }
      return data.map((row) => ({
        ...row,
        actor: row.actor_id ? (names.get(row.actor_id) ?? "—") : "Sistema",
      }));
    },
  });

  return (
    <Card>
      <h3 className="text-h3 font-bold">Auditoría</h3>
      <p className="mt-1 text-small text-nf-gris-texto">
        Quién hizo qué y cuándo. Muestra el tipo de cambio y las columnas
        tocadas, nunca los valores clínicos.
      </p>
      <div className="mt-3 max-w-xs">
        <Select
          label="Acción"
          value={action}
          onChange={(event) => {
            setAction(event.target.value);
            setLimit(PAGE);
          }}
        >
          <option value="">Todas</option>
          {Object.entries(actionLabels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      {logs.isPending && (
        <p role="status" className="mt-3">
          Cargando auditoría…
        </p>
      )}
      {logs.isError && (
        <p role="alert" className="mt-3 text-nf-error">
          No pudimos cargar la auditoría.
        </p>
      )}
      {logs.data && !logs.data.length && <EmptyState title="Sin registros" />}
      {logs.data && logs.data.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-small">
            <thead>
              <tr>
                <th className="p-2">Fecha</th>
                <th className="p-2">Quién</th>
                <th className="p-2">Acción</th>
                <th className="p-2">Registro</th>
                <th className="p-2">Columnas</th>
                <th className="p-2">Motivo</th>
              </tr>
            </thead>
            <tbody>
              {logs.data.map((row) => (
                <tr key={row.id} className="border-t border-nf-linea">
                  <td className="p-2 whitespace-nowrap">
                    {formatDate(row.occurred_at ?? "")}{" "}
                    {new Date(row.occurred_at ?? "").toLocaleTimeString("es-AR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="p-2">{row.actor}</td>
                  <td className="p-2">{actionLabel(row.action ?? "")}</td>
                  <td className="p-2">{tableLabel(row.table_name ?? "")}</td>
                  <td className="p-2">
                    {row.changed_columns?.join(", ") ?? "—"}
                  </td>
                  <td className="p-2">{row.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {logs.data.length === limit && (
            <button
              type="button"
              className="nf-button nf-button-secondary mt-3"
              onClick={() => setLimit(limit + PAGE)}
            >
              Ver más
            </button>
          )}
        </div>
      )}
    </Card>
  );
}
