import { Button, Card, EmptyState, Input, Select } from "@nutrifree/ui";
import type { Tables } from "@nutrifree/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { AuthClient } from "../auth/client";
import { localNumeric, readNumeric } from "../patients/clinical-number";
import {
  ClinicalText,
  ClinicalTextForm,
  FormValidationError,
  optionalText,
} from "../patients/clinical-text-form";
import { matchesTemplate, parseTags } from "../templates/templates-logic";
import {
  UNITS,
  formatQuantity,
  ingredientText,
  scaleFactor,
  scaleIngredients,
  toPayload,
} from "./recipes-logic";

type Recipe = Tables<"recipes">;
const BUCKET = "org-resources";
const MAX_BYTES = 10 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
};
const scopeLabels = {
  clinico: "Clínica",
  comercial: "Producción comercial",
} as const;

type Draft = { name: string; quantity: string; unit: string; notes: string };

async function loadIngredients(
  client: AuthClient,
  recipeId: string,
  signal?: AbortSignal,
) {
  const request = client
    .from("recipe_ingredients")
    .select("position, ingredient_name, quantity, unit, notes")
    .eq("recipe_id", recipeId)
    .order("position");
  const { data, error } = await (signal
    ? request.abortSignal(signal)
    : request);
  if (error) throw error;
  return data.map((row) => ({
    name: row.ingredient_name,
    quantity: row.quantity,
    unit: row.unit,
    notes: row.notes,
  }));
}

export function Recipes({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const cache = useQueryClient();
  const queryKey = ["recipes", organizationId];
  const [filters, setFilters] = useState({ text: "", tag: "", scope: "" });
  const [editing, setEditing] = useState<Recipe | "nueva" | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();

  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("recipes")
        .select("*")
        .eq("organization_id", organizationId)
        .is("archived_at", null)
        .order("name")
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => cache.invalidateQueries({ queryKey });

  if (query.isPending) return <p role="status">Cargando recetas…</p>;
  if (!query.data)
    return (
      <Card>
        <p role="alert">No pudimos cargar las recetas.</p>
        <Button onClick={() => void query.refetch()}>Reintentar</Button>
      </Card>
    );
  const all = query.data;
  const tags = [...new Set(all.flatMap((row) => row.tags))].sort();
  const rows = all.filter(
    (row) =>
      (!filters.scope || row.recipe_scope === filters.scope) &&
      matchesTemplate(
        {
          name: row.name,
          category: row.allergens.join(" "),
          objective: null,
          tags: row.tags,
        },
        filters,
      ),
  );

  async function archive(row: Recipe) {
    if (!window.confirm(`¿Archivar «${row.name}»? No se borra nada.`)) return;
    const { data, error } = await client
      .from("recipes")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", row.id)
      .select("id");
    if (error || !data.length) {
      setMessage({ ok: false, text: "No pudimos archivar la receta." });
      return;
    }
    setOpened(null);
    await refresh();
  }

  async function duplicate(row: Recipe) {
    setMessage(undefined);
    try {
      const id = crypto.randomUUID();
      const ingredients = await loadIngredients(client, row.id);
      const created = await client.from("recipes").insert({
        id,
        organization_id: organizationId,
        name: `${row.name} (copia)`.slice(0, 120),
        recipe_scope: row.recipe_scope,
        yield_quantity: row.yield_quantity,
        yield_unit: row.yield_unit,
        servings: row.servings,
        procedure: row.procedure,
        storage_instructions: row.storage_instructions,
        allergens: row.allergens,
        restrictions: row.restrictions,
        energy_kcal_per_serving: row.energy_kcal_per_serving,
        protein_g_per_serving: row.protein_g_per_serving,
        carbs_g_per_serving: row.carbs_g_per_serving,
        fat_g_per_serving: row.fat_g_per_serving,
        fiber_g_per_serving: row.fiber_g_per_serving,
        nutrition_source: row.nutrition_source,
        nutrition_validated: row.nutrition_validated,
        tags: row.tags,
      });
      if (created.error) throw created.error;
      const saved = await client.rpc("guardar_ingredientes_receta", {
        p_recipe_id: id,
        p_items: ingredients.map((item) => ({
          name: item.name,
          quantity: item.quantity === null ? null : String(item.quantity),
          unit: item.unit,
          notes: item.notes,
        })),
      });
      if (saved.error) throw saved.error;
      setMessage({ ok: true, text: "Receta duplicada (sin fotos)." });
      await refresh();
    } catch {
      setMessage({ ok: false, text: "No pudimos duplicar la receta." });
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h2 font-bold">Recetas</h2>
          <Button onClick={() => setEditing("nueva")}>Nueva receta</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Buscar (nombre, etiqueta o alérgeno)"
            value={filters.text}
            onChange={(event) =>
              setFilters({ ...filters, text: event.target.value })
            }
          />
          <Select
            label="Tipo"
            value={filters.scope}
            onChange={(event) =>
              setFilters({ ...filters, scope: event.target.value })
            }
          >
            <option value="">Todas</option>
            <option value="clinico">Clínica</option>
            <option value="comercial">Producción comercial</option>
          </Select>
          <Select
            label="Etiqueta"
            value={filters.tag}
            onChange={(event) =>
              setFilters({ ...filters, tag: event.target.value })
            }
          >
            <option value="">Todas</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </Select>
        </div>
        {message && (
          <p role={message.ok ? "status" : "alert"}>{message.text}</p>
        )}
      </Card>

      {all.length === 0 && (
        <Card>
          <EmptyState title="Todavía no hay recetas. Cargá la primera con sus ingredientes y procedimiento." />
        </Card>
      )}
      {all.length > 0 && rows.length === 0 && (
        <Card>
          <p>No encontramos recetas con esos filtros.</p>
        </Card>
      )}
      {rows.map((row) => (
        <Card key={row.id} className="space-y-2">
          <h3 className="font-bold wrap-anywhere">{row.name}</h3>
          <p className="text-small text-nf-gris-texto">
            {[
              scopeLabels[row.recipe_scope as keyof typeof scopeLabels],
              row.servings !== null
                ? `${formatQuantity(row.servings)} porciones`
                : null,
              row.allergens.length
                ? `Alérgenos: ${row.allergens.join(", ")}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              aria-label={`${opened === row.id ? "Cerrar" : "Ver"} ${row.name}`}
              onClick={() => setOpened(opened === row.id ? null : row.id)}
            >
              {opened === row.id ? "Cerrar" : "Ver y escalar porciones"}
            </Button>
            <Button
              variant="secondary"
              aria-label={`Editar ${row.name}`}
              onClick={() => setEditing(row)}
            >
              Editar
            </Button>
            <Button
              variant="secondary"
              aria-label={`Duplicar ${row.name}`}
              onClick={() => void duplicate(row)}
            >
              Duplicar
            </Button>
            <Button
              variant="secondary"
              aria-label={`Archivar ${row.name}`}
              onClick={() => void archive(row)}
            >
              Archivar
            </Button>
          </div>
          {opened === row.id && <Detail client={client} recipe={row} />}
        </Card>
      ))}

      {editing && (
        <RecipeForm
          key={editing === "nueva" ? "nueva" : editing.id}
          client={client}
          organizationId={organizationId}
          row={editing === "nueva" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await refresh();
          }}
        />
      )}
    </div>
  );
}

function Detail({ client, recipe }: { client: AuthClient; recipe: Recipe }) {
  const [servings, setServings] = useState(
    recipe.servings === null ? "" : String(recipe.servings),
  );
  const ingredients = useQuery({
    queryKey: ["recipe-ingredients", recipe.id],
    queryFn: ({ signal }) => loadIngredients(client, recipe.id, signal),
  });
  const photos = useQuery({
    queryKey: ["recipe-photos", recipe.id, recipe.photo_paths],
    enabled: recipe.photo_paths.length > 0,
    queryFn: async () =>
      Promise.all(
        recipe.photo_paths.map(async (path) => {
          const { data, error } = await client.storage
            .from(BUCKET)
            .createSignedUrl(path, 300);
          if (error) throw error;
          return data.signedUrl;
        }),
      ),
  });

  if (ingredients.isPending) return <p role="status">Cargando…</p>;
  if (!ingredients.data)
    return <p role="alert">No pudimos cargar los ingredientes.</p>;
  const target = Number(servings.replace(",", "."));
  const factor = scaleFactor(recipe.servings, target);
  const shown =
    factor === null
      ? ingredients.data
      : scaleIngredients(ingredients.data, factor);
  const scaled = factor !== null && factor !== 1;
  const hasNutrition = recipe.nutrition_validated;

  return (
    <div className="space-y-3">
      {recipe.servings !== null && (
        <Input
          label={`Porciones (receta original: ${formatQuantity(recipe.servings)})`}
          inputMode="decimal"
          value={servings}
          onChange={(event) => setServings(event.target.value)}
        />
      )}
      {scaled && (
        <p role="status" className="text-small">
          Cantidades escaladas a {formatQuantity(target)} porciones. Los datos
          nutricionales no se recalculan.
        </p>
      )}
      <ul className="list-disc pl-5">
        {shown.map((item) => (
          <li key={`${item.name}-${item.unit}-${item.quantity}`}>
            {ingredientText(item)}
          </li>
        ))}
      </ul>
      {recipe.yield_quantity !== null && (
        <p>
          Rendimiento: {formatQuantity(recipe.yield_quantity)}{" "}
          {recipe.yield_unit ?? ""}
          {scaled ? " (de la receta original)" : ""}
        </p>
      )}
      {recipe.procedure && (
        <p className="whitespace-pre-wrap">{recipe.procedure}</p>
      )}
      {recipe.storage_instructions && (
        <p>Conservación: {recipe.storage_instructions}</p>
      )}
      {recipe.restrictions.length > 0 && (
        <p>Restricciones: {recipe.restrictions.join(", ")}</p>
      )}
      {hasNutrition ? (
        <p className="text-small">
          Por porción (valores validados
          {scaled ? ", de la receta original" : ""}):{" "}
          {[
            recipe.energy_kcal_per_serving !== null &&
              `${formatQuantity(recipe.energy_kcal_per_serving)} kcal`,
            recipe.protein_g_per_serving !== null &&
              `${formatQuantity(recipe.protein_g_per_serving)} g de proteínas`,
            recipe.carbs_g_per_serving !== null &&
              `${formatQuantity(recipe.carbs_g_per_serving)} g de hidratos`,
            recipe.fat_g_per_serving !== null &&
              `${formatQuantity(recipe.fat_g_per_serving)} g de grasas`,
            recipe.fiber_g_per_serving !== null &&
              `${formatQuantity(recipe.fiber_g_per_serving)} g de fibra`,
          ]
            .filter(Boolean)
            .join(", ")}
          . Fuente: {recipe.nutrition_source}
        </p>
      ) : (
        <p className="text-small text-nf-gris-texto">
          Sin datos nutricionales validados.
        </p>
      )}
      {photos.data && (
        <div className="flex flex-wrap gap-2">
          {photos.data.map((url, index) => (
            <img
              key={url}
              src={url}
              alt={`Foto ${index + 1} de ${recipe.name}`}
              className="h-32 rounded-control object-cover"
            />
          ))}
        </div>
      )}
    </div>
  );
}

function RecipeForm({
  client,
  organizationId,
  row,
  onClose,
  onSaved,
}: {
  client: AuthClient;
  organizationId: string;
  row: Recipe | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const existing = useQuery({
    queryKey: ["recipe-ingredients", row?.id],
    enabled: row !== null,
    queryFn: ({ signal }) => loadIngredients(client, row?.id ?? "", signal),
  });
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [keptPhotos, setKeptPhotos] = useState<string[]>(
    row?.photo_paths ?? [],
  );

  if (row && existing.isPending) return <p role="status">Cargando receta…</p>;
  if (row && !existing.data)
    return <p role="alert">No pudimos cargar la receta.</p>;
  const rows: Draft[] =
    drafts ??
    (existing.data?.length
      ? existing.data.map((item) => ({
          name: item.name,
          quantity:
            item.quantity === null
              ? ""
              : String(item.quantity).replace(".", ","),
          unit: item.unit ?? "",
          notes: item.notes ?? "",
        }))
      : [{ name: "", quantity: "", unit: "", notes: "" }]);
  const update = (index: number, patch: Partial<Draft>) =>
    setDrafts(
      rows.map((entry, position) =>
        position === index ? { ...entry, ...patch } : entry,
      ),
    );

  return (
    <ClinicalTextForm
      label={row ? "Guardar cambios" : "Guardar receta"}
      save={async (form) => {
        const name = optionalText(form, "name");
        if (!name)
          throw new FormValidationError("Ingresá el nombre de la receta.");
        const payload = toPayload(rows);
        if (!payload)
          throw new FormValidationError(
            "Revisá los ingredientes: cada cantidad necesita una unidad y no puede ser negativa.",
          );
        const num = (field: string, label: string) => {
          const value = readNumeric(form, field, label, { allowZero: true });
          return value === null ? null : Number(value);
        };
        const nutrition = {
          energy_kcal_per_serving: num("energy", "calorías"),
          protein_g_per_serving: num("protein", "proteínas"),
          carbs_g_per_serving: num("carbs", "hidratos"),
          fat_g_per_serving: num("fat", "grasas"),
          fiber_g_per_serving: num("fiber", "fibra"),
        };
        const hasNutrition = Object.values(nutrition).some(
          (value) => value !== null,
        );
        const source = optionalText(form, "nutrition_source");
        if (hasNutrition && (!source || form.get("validated") !== "on"))
          throw new FormValidationError(
            "Los datos nutricionales necesitan su fuente y la confirmación de que están validados.",
          );
        if (!hasNutrition && (source || form.get("validated") === "on"))
          throw new FormValidationError(
            "Cargá al menos un dato nutricional o dejá vacíos la fuente y la validación.",
          );
        const servings = num("servings", "porciones");
        const yieldQuantity = num("yield_quantity", "rendimiento");
        if (
          (servings !== null && servings <= 0) ||
          (yieldQuantity !== null && yieldQuantity <= 0)
        )
          throw new FormValidationError(
            "Las porciones y el rendimiento deben ser mayores a cero.",
          );

        const photoPaths = [...keptPhotos];
        for (const entry of form.getAll("photos")) {
          if (!(entry instanceof File) || entry.size === 0) continue;
          if (!PHOTO_TYPES[entry.type] || entry.size > MAX_BYTES)
            throw new FormValidationError(
              "Las fotos deben ser JPG o PNG de hasta 10 MB.",
            );
          if (photoPaths.length >= 3)
            throw new FormValidationError("Una receta admite hasta 3 fotos.");
          const path = `${organizationId}/recipes/${crypto.randomUUID()}.${PHOTO_TYPES[entry.type]}`;
          const stored = await client.storage
            .from(BUCKET)
            .upload(path, entry, { contentType: entry.type, upsert: false });
          if (stored.error) throw stored.error;
          photoPaths.push(path);
        }

        const content = {
          name,
          recipe_scope: String(form.get("recipe_scope")),
          yield_quantity: yieldQuantity,
          yield_unit: optionalText(form, "yield_unit"),
          servings,
          procedure: optionalText(form, "procedure"),
          storage_instructions: optionalText(form, "storage_instructions"),
          allergens: parseTags(String(form.get("allergens") ?? "")),
          restrictions: parseTags(String(form.get("restrictions") ?? "")),
          photo_paths: photoPaths,
          ...nutrition,
          nutrition_source: hasNutrition ? source : null,
          nutrition_validated: hasNutrition,
          tags: parseTags(String(form.get("tags") ?? "")),
        };
        const id = row?.id ?? crypto.randomUUID();
        const saved = row
          ? await client.from("recipes").update(content).eq("id", id)
          : await client
              .from("recipes")
              .insert({ ...content, id, organization_id: organizationId });
        if (saved.error) throw saved.error;
        const items = await client.rpc("guardar_ingredientes_receta", {
          p_recipe_id: id,
          p_items: payload,
        });
        if (items.error) throw items.error;
        await onSaved();
      }}
    >
      <h3 className="text-h3 font-bold">
        {row ? "Editar receta" : "Nueva receta"}
      </h3>
      <div className="grid gap-3 md:grid-cols-3">
        <Input
          label="Nombre"
          name="name"
          defaultValue={row?.name ?? ""}
          required
        />
        <Select
          label="Tipo"
          name="recipe_scope"
          defaultValue={row?.recipe_scope ?? "clinico"}
        >
          <option value="clinico">Clínica</option>
          <option value="comercial">Producción comercial</option>
        </Select>
        <Input
          label="Porciones"
          name="servings"
          inputMode="decimal"
          defaultValue={localNumeric(row?.servings)}
        />
        <Input
          label="Rendimiento"
          name="yield_quantity"
          inputMode="decimal"
          defaultValue={localNumeric(row?.yield_quantity)}
        />
        <Input
          label="Unidad del rendimiento (g, ml, unidades…)"
          name="yield_unit"
          defaultValue={row?.yield_unit ?? ""}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="font-bold">Ingredientes</legend>
        {rows.map((entry, index) => (
          <div
            key={index}
            className="grid gap-2 md:grid-cols-[2fr_1fr_1fr_2fr_auto]"
          >
            <Input
              label="Ingrediente"
              value={entry.name}
              onChange={(event) => update(index, { name: event.target.value })}
            />
            <Input
              label="Cantidad"
              inputMode="decimal"
              value={entry.quantity}
              onChange={(event) =>
                update(index, { quantity: event.target.value })
              }
            />
            <Select
              label="Unidad"
              value={entry.unit}
              onChange={(event) => update(index, { unit: event.target.value })}
            >
              <option value="">—</option>
              {UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </Select>
            <Input
              label="Nota"
              value={entry.notes}
              onChange={(event) => update(index, { notes: event.target.value })}
            />
            <Button
              variant="secondary"
              aria-label={`Quitar el ingrediente ${index + 1}`}
              onClick={() =>
                setDrafts(
                  rows.length > 1
                    ? rows.filter((_, position) => position !== index)
                    : [{ name: "", quantity: "", unit: "", notes: "" }],
                )
              }
            >
              Quitar
            </Button>
          </div>
        ))}
        <Button
          variant="secondary"
          onClick={() =>
            setDrafts([
              ...rows,
              { name: "", quantity: "", unit: "", notes: "" },
            ])
          }
        >
          Agregar ingrediente
        </Button>
      </fieldset>

      <ClinicalText
        name="procedure"
        label="Procedimiento"
        value={row?.procedure}
      />
      <Input
        label="Conservación"
        name="storage_instructions"
        defaultValue={row?.storage_instructions ?? ""}
      />
      <div className="grid gap-3 md:grid-cols-3">
        <Input
          label="Alérgenos (separados por coma)"
          name="allergens"
          defaultValue={row?.allergens.join(", ") ?? ""}
        />
        <Input
          label="Restricciones (separadas por coma)"
          name="restrictions"
          defaultValue={row?.restrictions.join(", ") ?? ""}
        />
        <Input
          label="Etiquetas (separadas por coma)"
          name="tags"
          defaultValue={row?.tags.join(", ") ?? ""}
        />
      </div>

      <fieldset className="space-y-2">
        <legend className="font-bold">
          Datos nutricionales por porción (opcionales, solo validados)
        </legend>
        <p className="text-small text-nf-gris-texto">
          No se calculan ni se estiman: cargá solo valores con fuente.
        </p>
        <div className="grid gap-3 md:grid-cols-5">
          <Input
            label="kcal"
            name="energy"
            inputMode="decimal"
            defaultValue={localNumeric(row?.energy_kcal_per_serving)}
          />
          <Input
            label="Proteínas (g)"
            name="protein"
            inputMode="decimal"
            defaultValue={localNumeric(row?.protein_g_per_serving)}
          />
          <Input
            label="Hidratos (g)"
            name="carbs"
            inputMode="decimal"
            defaultValue={localNumeric(row?.carbs_g_per_serving)}
          />
          <Input
            label="Grasas (g)"
            name="fat"
            inputMode="decimal"
            defaultValue={localNumeric(row?.fat_g_per_serving)}
          />
          <Input
            label="Fibra (g)"
            name="fiber"
            inputMode="decimal"
            defaultValue={localNumeric(row?.fiber_g_per_serving)}
          />
        </div>
        <Input
          label="Fuente"
          name="nutrition_source"
          defaultValue={row?.nutrition_source ?? ""}
        />
        <label className="flex min-h-touch items-center gap-2">
          <input
            type="checkbox"
            name="validated"
            defaultChecked={row?.nutrition_validated ?? false}
          />
          Los datos están validados
        </label>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-bold">
          Fotos (hasta 3, JPG o PNG de hasta 10 MB)
        </legend>
        {keptPhotos.map((path, index) => (
          <p key={path} className="flex items-center gap-2">
            Foto {index + 1}
            <Button
              variant="secondary"
              aria-label={`Quitar la foto ${index + 1}`}
              onClick={() =>
                setKeptPhotos(keptPhotos.filter((entry) => entry !== path))
              }
            >
              Quitar
            </Button>
          </p>
        ))}
        <input
          name="photos"
          type="file"
          accept="image/jpeg,image/png"
          multiple
          className="nf-field"
          aria-label="Agregar fotos"
        />
      </fieldset>
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </ClinicalTextForm>
  );
}
