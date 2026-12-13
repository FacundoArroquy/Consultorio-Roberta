import { Card, Input, Select, formatClinical } from "@nutrifree/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AuthClient } from "../auth/client";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";
import { readNumeric } from "../patients/clinical-number";

export const compositionTypes = [
  ["masa_muscular_esqueletica", "Masa muscular esquelética"],
  ["masa_adiposa", "Masa adiposa"],
  ["masa_grasa", "Masa grasa"],
  ["masa_libre_grasa", "Masa libre de grasa"],
  ["masa_osea", "Masa ósea"],
  ["masa_residual", "Masa residual"],
  ["masa_piel", "Masa de la piel"],
] as const;

export const compositionLabels: Record<string, string> =
  Object.fromEntries(compositionTypes);

export function Composition({
  client,
  organizationId,
  patientId,
  assessmentId,
  readOnly,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string;
  assessmentId: string;
  readOnly: boolean;
}) {
  const cache = useQueryClient();
  const queryKey = ["anthropometry-results", organizationId, assessmentId];
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("anthropometry_results")
        .select("*")
        .eq("organization_id", organizationId)
        .eq("assessment_id", assessmentId)
        .is("archived_at", null)
        .order("created_at")
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  if (query.isPending) return <p role="status">Cargando composición…</p>;
  if (!query.data)
    return <p role="alert">No pudimos cargar la composición corporal.</p>;

  return (
    <div className="space-y-4">
      <Card>
        <h3 className="text-h3 font-bold">Composición corporal (externa)</h3>
        <p className="text-small text-nf-gris-texto">
          Resultados calculados fuera del sistema. La masa grasa y la masa
          adiposa son distintas: no se tratan como equivalentes ni se suman
          entre métodos.
        </p>
        {query.data.length ? (
          <ul className="mt-2 space-y-2">
            {query.data.map((result) => (
              <li key={result.id}>
                <strong>{compositionLabels[result.result_type]}</strong>:{" "}
                {formatClinical(result.value, "composicionKg", {
                  unit: result.unit,
                })}{" "}
                · {result.method_name} v{result.method_version}
                {result.source ? ` · ${result.source}` : ""}
                {result.observations ? ` · ${result.observations}` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2">Todavía no hay resultados de composición.</p>
        )}
      </Card>
      {!readOnly && (
        <ClinicalTextForm
          label="Agregar resultado externo"
          resetOnSave
          save={async (form) => {
            const type = optionalText(form, "result_type");
            const unit = optionalText(form, "unit");
            const method = optionalText(form, "method_name");
            const version = optionalText(form, "method_version");
            const value = readNumeric(form, "value", "valor", {
              max: unit === "%" ? 100 : undefined,
            });
            if (!type || !unit || !method || !version || value === null)
              throw new FormValidationError(
                "Completá el tipo, el valor, la unidad, el método y la versión.",
              );
            const { error } = await client
              .from("anthropometry_results")
              .insert({
                organization_id: organizationId,
                patient_id: patientId,
                assessment_id: assessmentId,
                result_type: type,
                value: Number(value),
                unit,
                origin: "externo",
                method_name: method,
                method_version: version,
                source: optionalText(form, "source"),
                observations: optionalText(form, "observations"),
              });
            if (error?.code === "23505")
              throw new FormValidationError(
                "Ya cargaste ese resultado con el mismo método y versión.",
              );
            if (error) throw error;
            await cache.invalidateQueries({ queryKey });
            await cache.invalidateQueries({
              queryKey: ["anthropometry", organizationId, patientId],
            });
          }}
        >
          <h3 className="text-h3 font-bold">Cargar resultado externo</h3>
          <div className="grid gap-3 md:grid-cols-3">
            <Select label="Resultado" name="result_type" required>
              <option value="">Elegí el resultado</option>
              {compositionTypes.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
            <Input label="Valor" name="value" inputMode="decimal" required />
            <Select label="Unidad" name="unit" defaultValue="kg" required>
              <option value="kg">kg</option>
              <option value="%">%</option>
            </Select>
            <Input label="Método" name="method_name" required />
            <Input label="Versión del método" name="method_version" required />
            <Input label="Fuente" name="source" />
          </div>
          <ClinicalText name="observations" label="Observación" />
        </ClinicalTextForm>
      )}
    </div>
  );
}
