import {
  Button,
  Card,
  Input,
  formatDate,
  methodActions,
  methodStatusLabels,
} from "@nutrifree/ui";
import type { MethodAction } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";
import { parseJsonField } from "./settings-logic";

type Method = Tables<"calculation_methods">;
const actionLabels: Record<MethodAction, string> = {
  validacion: "Pasar a validación",
  pendiente: "Volver a pendiente",
  aprobar: "Aprobar",
  obsoleto: "Marcar obsoleto",
};

export function MethodsSection({
  client,
  organizationId,
  canManage,
}: {
  client: AuthClient;
  organizationId: string;
  canManage: boolean;
}) {
  const cache = useQueryClient();
  const queryKey = ["calculation-methods", organizationId];
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("calculation_methods")
        .select("*")
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .order("code")
        .order("version", { ascending: false })
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });

  async function run(method: Method, action: MethodAction) {
    setMessage(undefined);
    if (
      action === "aprobar" &&
      !window.confirm(
        `¿Aprobar «${method.name}» v${method.version}? Una vez aprobado no se puede editar y se podrá usar en los cálculos. Queda registrado quién y cuándo lo aprobó.`,
      )
    )
      return;
    if (
      action === "obsoleto" &&
      !window.confirm("¿Marcar este método como obsoleto? Ya no se podrá usar.")
    )
      return;
    const { error } =
      action === "aprobar"
        ? await client.rpc("aprobar_metodo", { p_method_id: method.id })
        : await client.rpc("cambiar_estado_metodo", {
            p_method_id: method.id,
            p_status: action,
          });
    if (error) {
      setMessage({
        ok: false,
        text: "No tenés permiso para cambiar esto. Pedíselo a la administradora.",
      });
      return;
    }
    await cache.invalidateQueries({ queryKey });
  }

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-h3 font-bold">Métodos de cálculo</h3>
        {canManage && (
          <Button onClick={() => setCreating(true)}>Nuevo método</Button>
        )}
      </div>
      <p className="text-small text-nf-gris-texto">
        Solo un método aprobado se usa en los cálculos. Cada resultado guarda el
        método y su versión.
      </p>
      {query.isPending && <p role="status">Cargando…</p>}
      {query.isError && <p role="alert">No pudimos cargar los métodos.</p>}
      {query.data?.length === 0 && <p>Todavía no hay métodos registrados.</p>}
      {message && <p role="alert">{message.text}</p>}
      <ul className="space-y-3">
        {query.data?.map((method) => (
          <li
            key={method.id}
            className="space-y-1 border-t border-nf-linea pt-2"
          >
            <p>
              <strong className="wrap-anywhere">{method.name}</strong> ·{" "}
              {method.code} v{method.version}{" "}
              <span className="rounded-control bg-nf-sistema px-2 py-1">
                {
                  methodStatusLabels[
                    method.status as keyof typeof methodStatusLabels
                  ]
                }
              </span>
            </p>
            <p className="text-small text-nf-gris-texto">
              {[method.author, method.year, method.publication]
                .filter(Boolean)
                .join(" · ")}
              {method.approved_on
                ? ` · Aprobado el ${formatDate(method.approved_on)}`
                : ""}
            </p>
            {canManage && (
              <div className="flex flex-wrap gap-2">
                {methodActions(method.status).map((action) => (
                  <Button
                    key={action}
                    variant="secondary"
                    aria-label={`${actionLabels[action]}: ${method.name} v${method.version}`}
                    onClick={() => void run(method, action)}
                  >
                    {actionLabels[action]}
                  </Button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {creating && (
        <ClinicalTextForm
          label="Registrar método"
          save={async (form) => {
            const code = optionalText(form, "code");
            const name = optionalText(form, "name");
            const version = optionalText(form, "version");
            if (!code || !name || !version)
              throw new FormValidationError(
                "Ingresá código, nombre y versión.",
              );
            if (!/^[a-z0-9_]{2,60}$/.test(code))
              throw new FormValidationError(
                "El código usa solo minúsculas, números y guion bajo.",
              );
            const yearText = optionalText(form, "year");
            const year = yearText === null ? null : Number(yearText);
            if (
              year !== null &&
              (!Number.isInteger(year) || year < 1800 || year > 2100)
            )
              throw new FormValidationError(
                "Ingresá un año válido de cuatro cifras.",
              );
            const variables = parseJsonField(optionalText(form, "variables"));
            const units = parseJsonField(optionalText(form, "units"));
            const coefficients = parseJsonField(
              optionalText(form, "coefficients"),
            );
            if (
              variables === undefined ||
              units === undefined ||
              coefficients === undefined
            )
              throw new FormValidationError(
                "Variables, unidades y coeficientes tienen que ser JSON válido.",
              );
            const { error } = await client.from("calculation_methods").insert({
              organization_id: organizationId,
              code,
              name,
              version,
              author: optionalText(form, "author"),
              publication: optionalText(form, "publication"),
              year,
              variables,
              units,
              coefficients,
              restrictions: optionalText(form, "restrictions"),
              population: optionalText(form, "population"),
              precision_notes: optionalText(form, "precision_notes"),
            });
            if (error)
              throw new FormValidationError(
                error.code === "23505"
                  ? "Ya existe ese código con esa versión. Registrá una versión nueva."
                  : "No pudimos registrar el método.",
              );
            setCreating(false);
            await cache.invalidateQueries({ queryKey });
          }}
        >
          <h4 className="font-bold">Nuevo método (queda pendiente)</h4>
          <div className="grid gap-3 md:grid-cols-3">
            <Input label="Código (ej. imc)" name="code" required />
            <Input label="Nombre" name="name" required />
            <Input label="Versión" name="version" required />
            <Input label="Autor" name="author" />
            <Input label="Año" name="year" inputMode="numeric" />
            <Input label="Publicación" name="publication" />
          </div>
          <ClinicalText name="variables" label="Variables (JSON, opcional)" />
          <ClinicalText
            name="units"
            label="Unidades por variable (JSON, opcional)"
          />
          <ClinicalText
            name="coefficients"
            label="Coeficientes publicados (JSON, opcional)"
          />
          <ClinicalText name="restrictions" label="Restricciones" />
          <Input label="Población" name="population" />
          <Input label="Precisión" name="precision_notes" />
          <Button variant="secondary" onClick={() => setCreating(false)}>
            Cancelar
          </Button>
        </ClinicalTextForm>
      )}
    </Card>
  );
}
