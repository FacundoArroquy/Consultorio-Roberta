import { Button, Card, Input, Select, formatDate } from "@nutrifree/ui";
import type { Tables, TablesInsert } from "@nutrifree/types";
import { birthDateToIso } from "@nutrifree/validation";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import { localNumeric, readNumeric } from "../patients/clinical-number";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";
import { laboratoryKey, slugify } from "./laboratory-data";

type Analyte = Tables<"laboratory_analytes">;
type Result = Tables<"laboratory_results">;

const BUCKET = "patient-files";
const MAX_BYTES = 10 * 1024 * 1024;
const MIME = ["application/pdf", "image/jpeg", "image/png"];
const CUSTOM = "__otro";
const FILE_ERROR = "Solo se aceptan PDF, JPG o PNG de hasta 10 MB.";

export function StudyForm({
  client,
  organizationId,
  patientId,
  analytes,
  results,
  today,
}: {
  client: AuthClient;
  organizationId: string;
  patientId: string;
  analytes: Analyte[];
  results: Result[];
  today: string;
}) {
  const cache = useQueryClient();
  const [rows, setRows] = useState<number[]>([0]);
  const [next, setNext] = useState(1);
  const categories = [...new Set(analytes.map((a) => a.category ?? "Otros"))];

  return (
    <ClinicalTextForm
      label="Guardar estudio"
      resetOnSave
      save={async (form) => {
        const extractedOn = birthDateToIso(
          optionalText(form, "extracted_on") ?? "",
        );
        if (!extractedOn)
          throw new FormValidationError(
            "Ingresá la fecha de extracción en formato DD/MM/AAAA.",
          );
        const reportedText = optionalText(form, "reported_on");
        const reportedOn = reportedText ? birthDateToIso(reportedText) : null;
        if (reportedText && !reportedOn)
          throw new FormValidationError(
            "Ingresá la fecha del informe en formato DD/MM/AAAA.",
          );
        if (reportedOn && reportedOn < extractedOn)
          throw new FormValidationError(
            "La fecha del informe no puede ser anterior a la extracción.",
          );

        const file = form.get("file");
        const attachment = file instanceof File && file.size > 0 ? file : null;
        if (
          attachment &&
          (!MIME.includes(attachment.type) || attachment.size > MAX_BYTES)
        )
          throw new FormValidationError(FILE_ERROR);

        const studyId = crypto.randomUUID();
        const identity = {
          organization_id: organizationId,
          patient_id: patientId,
        };
        const newAnalytes: (typeof analytes)[number][] = [];
        const picked = new Set<string>();
        const inserts = rows.flatMap<TablesInsert<"laboratory_results">>(
          (key) => {
            const choice = optionalText(form, `r${key}_analyte`);
            if (!choice) return [];
            let analyte: Pick<Analyte, "id" | "name" | "result_kind">;
            if (choice === CUSTOM) {
              const name = optionalText(form, `r${key}_custom_name`);
              const kind = optionalText(form, `r${key}_custom_kind`);
              if (!name || (kind !== "numerico" && kind !== "cualitativo"))
                throw new FormValidationError(
                  "Completá el nombre y el tipo del analito nuevo.",
                );
              const code = `personalizado_${slugify(name)}`;
              const existing = analytes.find((a) => a.code === code);
              analyte = existing ?? {
                id: crypto.randomUUID(),
                name,
                result_kind: kind,
              };
              if (!existing)
                newAnalytes.push({
                  ...analyte,
                  code,
                  category: "Personalizado",
                  default_unit: optionalText(form, `r${key}_unit`),
                } as Analyte);
            } else {
              const found = analytes.find((a) => a.id === choice);
              if (!found)
                throw new FormValidationError("Elegí un analito válido.");
              analyte = found;
            }
            if (picked.has(analyte.id))
              throw new FormValidationError(
                `${analyte.name} está repetido en este estudio.`,
              );
            picked.add(analyte.id);

            const comparator = optionalText(form, `r${key}_comparator`);
            const base = {
              ...identity,
              study_id: studyId,
              analyte_id: analyte.id,
              reference_text: optionalText(form, `r${key}_reference_text`),
              analytical_method: optionalText(form, `r${key}_method`),
              observations: optionalText(form, `r${key}_observations`),
            };
            if (analyte.result_kind === "cualitativo") {
              const value = optionalText(form, `r${key}_qualitative`);
              if (!value)
                throw new FormValidationError(
                  `Falta el resultado de ${analyte.name}.`,
                );
              return [{ ...base, qualitative_value: value }];
            }
            const value = readNumeric(form, `r${key}_value`, analyte.name, {
              allowZero: true,
            });
            const unit = optionalText(form, `r${key}_unit`);
            if (value === null || !unit)
              throw new FormValidationError(
                `Completá el valor y la unidad de ${analyte.name}.`,
              );
            const low = readNumeric(
              form,
              `r${key}_low`,
              `${analyte.name} (límite inferior)`,
              { allowZero: true },
            );
            const high = readNumeric(
              form,
              `r${key}_high`,
              `${analyte.name} (límite superior)`,
              { allowZero: true },
            );
            if (low !== null && high !== null && Number(low) > Number(high))
              throw new FormValidationError(
                `El límite inferior de ${analyte.name} supera al superior.`,
              );
            return [
              {
                ...base,
                numeric_value: Number(value),
                unit,
                comparator:
                  comparator === "<" || comparator === ">" ? comparator : null,
                reference_low: low === null ? null : Number(low),
                reference_high: high === null ? null : Number(high),
              },
            ];
          },
        );
        if (!inserts.length && !attachment)
          throw new FormValidationError(
            "Cargá al menos un resultado o adjuntá el archivo del laboratorio.",
          );

        const study = await client.from("laboratory_studies").insert({
          id: studyId,
          ...identity,
          extracted_on: extractedOn,
          reported_on: reportedOn,
          laboratory_name: optionalText(form, "laboratory_name"),
          study_type: optionalText(form, "study_type"),
          requesting_professional: optionalText(
            form,
            "requesting_professional",
          ),
          observations: optionalText(form, "observations"),
        });
        if (study.error) throw study.error;

        if (newAnalytes.length) {
          const created = await client.from("laboratory_analytes").insert(
            newAnalytes.map((a) => ({
              id: a.id,
              organization_id: organizationId,
              code: a.code,
              name: a.name,
              category: a.category,
              result_kind: a.result_kind,
              default_unit: a.default_unit,
              is_custom: true,
            })),
          );
          if (created.error) throw created.error;
        }
        if (inserts.length) {
          const saved = await client.from("laboratory_results").insert(inserts);
          if (saved.error) throw saved.error;
        }
        if (attachment) {
          const documentId = crypto.randomUUID();
          const registered = await client.rpc("registrar_adjunto_estudio", {
            p_id: documentId,
            p_study_id: studyId,
            p_title: attachment.name.slice(0, 120) || "Informe del laboratorio",
            p_size: attachment.size,
            p_mime: attachment.type,
          });
          if (registered.error) throw registered.error;
          const upload = await client.storage
            .from(BUCKET)
            .upload(registered.data, attachment, {
              contentType: attachment.type,
              upsert: false,
            });
          if (upload.error) throw upload.error;
          const confirmed = await client.rpc("confirmar_adjunto_consulta", {
            p_document_id: documentId,
          });
          if (confirmed.error) throw confirmed.error;
        }
        setRows([0]);
        setNext(1);
        await cache.invalidateQueries({
          queryKey: laboratoryKey(organizationId, patientId),
        });
      }}
    >
      <h3 className="text-h3 font-bold">Nuevo estudio</h3>
      <div className="grid gap-3 md:grid-cols-3">
        <Input
          label="Fecha de extracción"
          name="extracted_on"
          hint="DD/MM/AAAA"
          defaultValue={formatDate(today)}
          required
        />
        <Input label="Fecha del informe" name="reported_on" hint="DD/MM/AAAA" />
        <Input label="Laboratorio" name="laboratory_name" />
        <Input label="Tipo de estudio" name="study_type" />
        <Input label="Profesional solicitante" name="requesting_professional" />
        <div>
          <label className="block" htmlFor="study-file">
            Archivo original (PDF, JPG o PNG, hasta 10 MB)
          </label>
          <input
            id="study-file"
            name="file"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="nf-field"
          />
        </div>
      </div>

      <fieldset className="space-y-3">
        <legend className="font-bold">Resultados</legend>
        {rows.map((key) => (
          <ResultRow
            key={key}
            index={key}
            analytes={analytes}
            categories={categories}
            results={results}
            onRemove={
              rows.length > 1
                ? () => setRows(rows.filter((entry) => entry !== key))
                : undefined
            }
          />
        ))}
        <Button
          variant="secondary"
          onClick={() => {
            setRows([...rows, next]);
            setNext(next + 1);
          }}
        >
          Agregar resultado
        </Button>
      </fieldset>
      <ClinicalText name="observations" label="Observaciones del estudio" />
    </ClinicalTextForm>
  );
}

function ResultRow({
  index,
  analytes,
  categories,
  results,
  onRemove,
}: {
  index: number;
  analytes: Analyte[];
  categories: string[];
  results: Result[];
  onRemove?: () => void;
}) {
  const [choice, setChoice] = useState("");
  const [unit, setUnit] = useState("");
  const [customKind, setCustomKind] = useState("numerico");
  const analyte = analytes.find((entry) => entry.id === choice);
  const qualitative =
    choice === CUSTOM
      ? customKind === "cualitativo"
      : analyte?.result_kind === "cualitativo";
  const previousUnits = [
    ...new Set(
      results
        .filter((entry) => entry.analyte_id === choice && entry.unit)
        .map((entry) => entry.unit as string),
    ),
  ];
  const mismatch =
    unit.trim() && previousUnits.length && !previousUnits.includes(unit.trim());
  const name = (field: string) => `r${index}_${field}`;

  return (
    <Card>
      <div className="grid gap-3 md:grid-cols-4">
        <Select
          label="Analito"
          name={name("analyte")}
          value={choice}
          onChange={(event) => {
            const value = event.target.value;
            setChoice(value);
            const found = analytes.find((entry) => entry.id === value);
            if (found?.default_unit) setUnit(found.default_unit);
          }}
        >
          <option value="">Elegí el analito</option>
          {categories.map((category) => (
            <optgroup key={category} label={category}>
              {analytes
                .filter((entry) => (entry.category ?? "Otros") === category)
                .map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
            </optgroup>
          ))}
          <option value={CUSTOM}>Otro analito…</option>
        </Select>
        {choice === CUSTOM && (
          <>
            <Input label="Nombre del analito" name={name("custom_name")} />
            <Select
              label="Tipo de resultado"
              name={name("custom_kind")}
              value={customKind}
              onChange={(event) => setCustomKind(event.target.value)}
            >
              <option value="numerico">Numérico</option>
              <option value="cualitativo">Cualitativo</option>
            </Select>
          </>
        )}
        {choice && qualitative && (
          <Input label="Resultado" name={name("qualitative")} />
        )}
        {choice && !qualitative && (
          <>
            <Select label="Operador" name={name("comparator")} defaultValue="">
              <option value="">=</option>
              <option value="<">&lt;</option>
              <option value=">">&gt;</option>
            </Select>
            <Input
              label="Valor"
              name={name("value")}
              inputMode="decimal"
              defaultValue={localNumeric(undefined)}
            />
            <Input
              label="Unidad"
              name={name("unit")}
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
            />
            <Input
              label="Límite inferior"
              name={name("low")}
              inputMode="decimal"
            />
            <Input
              label="Límite superior"
              name={name("high")}
              inputMode="decimal"
            />
          </>
        )}
        {choice && (
          <>
            <Input label="Texto de referencia" name={name("reference_text")} />
            <Input label="Método analítico" name={name("method")} />
            <Input label="Observaciones" name={name("observations")} />
          </>
        )}
      </div>
      {mismatch && (
        <p role="status" className="mt-2 text-small text-nf-gris-texto">
          Este analito ya tiene datos en {previousUnits.join(" y ")}. Para
          graficarlo junto, cargalo en la misma unidad.
        </p>
      )}
      {onRemove && (
        <Button variant="secondary" className="mt-2" onClick={onRemove}>
          Quitar resultado
        </Button>
      )}
    </Card>
  );
}
