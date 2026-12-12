import { formatClinical, formatDate } from "@nutrifree/ui";
import { evolutionIndicators } from "./evolution-indicators";
import type { EvolutionRow } from "./evolution-indicators";

export const NOTE_LIMIT = 140;

export const carnetColumns = [
  { id: "peso", title: "Peso (kg)" },
  { id: "imc", title: "IMC (kg/m²)" },
  { id: "cintura", title: "Cintura (cm)" },
  { id: "grasa_omron_pct", title: "Grasa (%)" },
  { id: "musculo_omron_pct", title: "Músculo (%)" },
  { id: "visceral_omron", title: "Visceral (nivel)" },
  { id: "notas", title: "Notas" },
] as const;

export type CarnetColumnId = (typeof carnetColumns)[number]["id"];

export type CarnetSnapshot = {
  version: 1;
  patient_name: string;
  generated_on: string;
  columns: { id: string; title: string }[];
  rows: {
    consultation_id: string;
    date: string;
    cells: Record<string, string>;
  }[];
  method: string;
};

const measuredNames: Record<string, string> = {
  peso: "peso",
  imc: "IMC",
  cintura: "cintura",
};
const estimatedNames: Record<string, string> = {
  grasa_omron_pct: "grasa",
  musculo_omron_pct: "músculo",
  visceral_omron: "grasa visceral",
};

function joinNames(names: string[]) {
  const last = names.at(-1) ?? "";
  const text =
    names.length > 1
      ? `${names.slice(0, -1).join(", ")} ${/^i/i.test(last) ? "e" : "y"} ${last}`
      : last;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function methodNote(
  columnIds: readonly string[],
  rows: readonly EvolutionRow[],
) {
  const pick = (names: Record<string, string>) =>
    Object.entries(names)
      .filter(([id]) => columnIds.includes(id))
      .map(([, name]) => name);
  const measured = pick(measuredNames);
  const estimated = pick(estimatedNames);
  const devices = [
    ...new Set(rows.flatMap((row) => row.omron_device_model ?? [])),
  ];
  return [
    measured.length ? `${joinNames(measured)}: medidos en consulta.` : "",
    estimated.length
      ? `${joinNames(estimated)}: estimación con equipo Omron${devices.length ? ` (${devices.join(", ")})` : ""}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function buildCarnetSnapshot({
  patientName,
  rows,
  columnIds,
  notes,
  generatedOn,
}: {
  patientName: string;
  rows: readonly EvolutionRow[];
  columnIds: readonly string[];
  notes: Readonly<Record<string, string>>;
  generatedOn: string;
}): CarnetSnapshot {
  const columns = carnetColumns.filter((column) =>
    columnIds.includes(column.id),
  );
  return {
    version: 1,
    patient_name: patientName,
    generated_on: generatedOn,
    columns: columns.map(({ id, title }) => ({ id, title })),
    rows: rows.map((row) => ({
      consultation_id: row.consultation_id,
      date: formatDate(row.consultation_on),
      cells: Object.fromEntries(
        columns.map((column) => {
          if (column.id === "notas")
            return [column.id, (notes[row.consultation_id] ?? "").trim()];
          const indicator = evolutionIndicators.find((i) => i.id === column.id);
          return [
            column.id,
            indicator
              ? formatClinical(indicator.value(row), indicator.magnitude)
              : "",
          ];
        }),
      ),
    })),
    method: methodNote(columnIds, rows),
  };
}
