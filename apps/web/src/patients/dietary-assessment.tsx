import { Card, Input, formatDate, toLocalDate } from "@nutrifree/ui";
import { birthDateToIso } from "@nutrifree/validation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router";
import type { AuthClient } from "../auth/client";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "./clinical-text-form";

const groups = [
  {
    title: "Comidas y horarios",
    fields: {
      meal_schedule: "Horarios de comidas",
      breakfast: "Desayuno",
      lunch: "Almuerzo",
      afternoon_snack: "Merienda",
      dinner: "Cena",
      snacks: "Colaciones",
    },
  },
  {
    title: "Alimentos y bebidas",
    fields: {
      fruits: "Frutas",
      vegetables: "Verduras",
      meats: "Carnes",
      dairy: "Lácteos",
      legumes: "Legumbres",
      cereals: "Cereales",
      beverages: "Bebidas",
      hydration: "Hidratación",
      alcohol: "Alcohol",
    },
  },
  {
    title: "Organización y preferencias",
    fields: {
      preferences: "Preferencias",
      dislikes: "Rechazos",
      restrictions: "Restricciones",
      eating_out: "Comidas fuera del hogar",
      food_organization: "Compras y cocina",
      barriers: "Barreras",
      recall_24h: "Registro de 24 horas",
      free_text: "Observaciones",
    },
  },
  {
    title: "Actividad y hábitos",
    fields: {
      sport: "Deporte",
      sport_position: "Posición",
      activity_frequency: "Frecuencia",
      activity_duration: "Duración",
      activity_intensity: "Intensidad",
      activity_schedule: "Horarios de entrenamiento",
      competitions: "Competencias",
      sleep: "Sueño",
      rest: "Descanso",
      stress: "Estrés",
      smoking: "Tabaquismo",
    },
  },
] as const;

export function DietaryAssessment({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const { patientId = "" } = useParams();
  const cache = useQueryClient();
  const queryKey = ["dietary-assessments", organizationId, patientId];
  const records = useQuery({
    queryKey,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("dietary_assessments")
        .select("*")
        .eq("organization_id", organizationId)
        .eq("patient_id", patientId)
        .is("archived_at", null)
        .order("assessed_on", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(50)
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  if (records.isPending) return <p role="status">Cargando anamnesis…</p>;
  if (!records.data) return <p role="alert">No pudimos cargar la anamnesis.</p>;
  const customFields = groups.flatMap(({ fields }) => Object.keys(fields));

  return (
    <div className="space-y-4">
      <ClinicalTextForm
        resetOnSave
        label="Guardar anamnesis"
        save={async (form) => {
          const assessed_on = birthDateToIso(
            String(form.get("assessed_on") ?? ""),
          );
          const today = toLocalDate(new Date());
          const mealsText = optionalText(form, "meals_per_day");
          const meals_per_day = mealsText === null ? null : Number(mealsText);
          if (!assessed_on || !today || assessed_on > today)
            throw new FormValidationError(
              "Ingresá una fecha válida en formato DD/MM/AAAA.",
            );
          if (
            meals_per_day !== null &&
            (!Number.isInteger(meals_per_day) ||
              meals_per_day < 0 ||
              meals_per_day > 12)
          ) {
            throw new FormValidationError(
              "Ingresá entre 0 y 12 comidas por día.",
            );
          }
          const values = {
            assessed_on,
            meals_per_day,
            ...Object.fromEntries(
              customFields.map((key) => [key, optionalText(form, key)]),
            ),
          };
          const { error } = await client.from("dietary_assessments").insert({
            ...values,
            organization_id: organizationId,
            patient_id: patientId,
          });
          if (error) throw error;
          await cache.invalidateQueries({ queryKey });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Fecha de evaluación"
            name="assessed_on"
            hint="DD/MM/AAAA"
            defaultValue={formatDate(new Date())}
            required
          />
          <Input
            label="Comidas por día"
            name="meals_per_day"
            type="number"
            min={0}
            max={12}
            step={1}
          />
        </div>
        {groups.map(({ title, fields }) => (
          <details
            key={title}
            className="rounded-control border border-nf-linea p-3"
            open={title === "Comidas y horarios"}
          >
            <summary className="cursor-pointer font-bold">{title}</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {Object.entries(fields).map(([name, label]) => (
                <ClinicalText key={name} name={name} label={label} />
              ))}
            </div>
          </details>
        ))}
      </ClinicalTextForm>
      <Card className="space-y-3">
        <h3 className="text-h2 font-bold">Evaluaciones anteriores</h3>
        {!records.data.length && <p>Todavía no hay evaluaciones guardadas.</p>}
        {records.data.map((record) => (
          <details
            key={record.id}
            className="rounded-control border border-nf-linea p-3"
          >
            <summary className="cursor-pointer font-bold">
              {formatDate(record.assessed_on)}
            </summary>
            <dl className="mt-3 space-y-2">
              <div>
                <dt className="font-bold">Comidas por día</dt>
                <dd>{record.meals_per_day ?? "—"}</dd>
              </div>
              {groups
                .flatMap(({ fields }) => Object.entries(fields))
                .map(([key, title]) => {
                  const value = record[key as keyof typeof record];
                  return typeof value === "string" && value ? (
                    <div key={key}>
                      <dt className="font-bold">{title}</dt>
                      <dd className="whitespace-pre-wrap">{value}</dd>
                    </div>
                  ) : null;
                })}
            </dl>
          </details>
        ))}
      </Card>
    </div>
  );
}
