import type { ClinicalMagnitude, EvolutionReading } from "@nutrifree/ui";
import type { Database } from "@nutrifree/types";

type EvolutionView = Database["public"]["Views"]["v_patient_evolution"]["Row"];

export type EvolutionRow = EvolutionView & {
  consultation_id: string;
  consultation_on: string;
};

export type EvolutionIndicator = {
  /** Coincide con `clinical_goals.indicator` cuando el indicador admite objetivo. */
  id: string;
  label: string;
  unit: string;
  magnitude: ClinicalMagnitude;
  source: "antropometria" | "omron";
  value: (row: EvolutionRow) => number | null;
  hasGoal: boolean;
};

export const evolutionIndicators: readonly EvolutionIndicator[] = [
  {
    id: "peso",
    label: "Peso",
    unit: "kg",
    magnitude: "peso",
    source: "antropometria",
    value: (row) => row.weight_kg,
    hasGoal: true,
  },
  {
    id: "imc",
    label: "IMC",
    unit: "kg/m²",
    magnitude: "imc",
    source: "antropometria",
    value: (row) => row.bmi,
    hasGoal: true,
  },
  {
    id: "cintura",
    label: "Cintura",
    unit: "cm",
    magnitude: "perimetro",
    source: "antropometria",
    value: (row) => row.waist_cm,
    hasGoal: true,
  },
  {
    id: "grasa_omron_pct",
    label: "Grasa corporal",
    unit: "%",
    magnitude: "porcentaje",
    source: "omron",
    value: (row) => row.body_fat_pct,
    hasGoal: true,
  },
  {
    id: "musculo_omron_pct",
    label: "Músculo esquelético",
    unit: "%",
    magnitude: "porcentaje",
    source: "omron",
    value: (row) => row.skeletal_muscle_pct,
    hasGoal: true,
  },
  {
    id: "visceral_omron",
    label: "Nivel de grasa visceral",
    unit: "nivel",
    magnitude: "numero",
    source: "omron",
    value: (row) => row.visceral_fat_level,
    hasGoal: false,
  },
  {
    id: "masa_grasa_omron",
    label: "Masa grasa",
    unit: "kg",
    magnitude: "composicionKg",
    source: "omron",
    value: (row) => row.fat_mass_kg,
    hasGoal: true,
  },
  {
    id: "masa_libre_omron",
    label: "Masa libre de grasa",
    unit: "kg",
    magnitude: "composicionKg",
    source: "omron",
    value: (row) => row.fat_free_mass_kg,
    hasGoal: true,
  },
];

export function readingDate(indicator: EvolutionIndicator, row: EvolutionRow) {
  return (
    (indicator.source === "omron"
      ? row.omron_measured_on
      : row.body_measured_on) ?? row.consultation_on
  );
}

export function readingsOf(
  indicator: EvolutionIndicator,
  rows: readonly EvolutionRow[],
): EvolutionReading[] {
  return rows.map((row) => ({
    key: row.consultation_id,
    date: readingDate(indicator, row),
    value: indicator.value(row),
    method:
      indicator.source === "omron"
        ? (row.omron_device_model ?? undefined)
        : undefined,
  }));
}
