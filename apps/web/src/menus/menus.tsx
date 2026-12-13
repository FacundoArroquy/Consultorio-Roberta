import { Button, Card, Dialog, EmptyState, Input, Select } from "@nutrifree/ui";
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
import { headerFromConfig } from "../reports/report-model";
import { matchesTemplate, parseTags } from "../templates/templates-logic";
import { DAYS, MEALS, cellKey, cellLines, isEmptyCell } from "./menus-logic";
import type { Cell } from "./menus-logic";

type Menu = Tables<"weekly_menus">;
type Item = Tables<"weekly_menu_items">;

export function Menus({
  client,
  organizationId,
}: {
  client: AuthClient;
  organizationId: string;
}) {
  const cache = useQueryClient();
  const queryKey = ["weekly-menus", organizationId];
  const [filters, setFilters] = useState({ text: "", tag: "" });
  const [editing, setEditing] = useState<Menu | "nuevo" | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();

  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("weekly_menus")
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

  if (query.isPending) return <p role="status">Cargando menús…</p>;
  if (!query.data)
    return (
      <Card>
        <p role="alert">No pudimos cargar los menús.</p>
        <Button onClick={() => void query.refetch()}>Reintentar</Button>
      </Card>
    );
  const all = query.data;
  const tags = [...new Set(all.flatMap((row) => row.tags))].sort();
  const rows = all.filter((row) =>
    matchesTemplate({ ...row, objective: row.notes }, filters),
  );

  async function archive(row: Menu) {
    if (!window.confirm(`¿Archivar «${row.name}»? No se borra nada.`)) return;
    const { data, error } = await client
      .from("weekly_menus")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", row.id)
      .select("id");
    if (error || !data.length) {
      setMessage({ ok: false, text: "No pudimos archivar el menú." });
      return;
    }
    setOpened(null);
    await refresh();
  }

  async function duplicate(row: Menu) {
    setMessage(undefined);
    const id = crypto.randomUUID();
    const created = await client.from("weekly_menus").insert({
      id,
      organization_id: organizationId,
      name: `${row.name} (copia)`.slice(0, 120),
      category: row.category,
      hide_quantities: row.hide_quantities,
      notes: row.notes,
      tags: row.tags,
    });
    const items = created.error
      ? null
      : await client
          .from("weekly_menu_items")
          .select("day_of_week, meal_type, preparation, ingredients, notes")
          .eq("weekly_menu_id", row.id);
    if (created.error || items?.error) {
      setMessage({ ok: false, text: "No pudimos duplicar el menú." });
      return;
    }
    if (items?.data.length) {
      const copy = await client.from("weekly_menu_items").insert(
        items.data.map((item) => ({
          ...item,
          organization_id: organizationId,
          weekly_menu_id: id,
        })),
      );
      if (copy.error) {
        setMessage({
          ok: false,
          text: "Duplicamos el menú, pero no pudimos copiar la grilla.",
        });
        await refresh();
        return;
      }
    }
    setMessage({ ok: true, text: "Menú duplicado." });
    await refresh();
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h2 font-bold">Menús</h2>
          <Button onClick={() => setEditing("nuevo")}>Nuevo menú</Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Buscar"
            value={filters.text}
            onChange={(event) =>
              setFilters({ ...filters, text: event.target.value })
            }
          />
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
          <EmptyState title="No hay menús. Armá uno semanal y reutilizalo con distintos pacientes." />
        </Card>
      )}
      {all.length > 0 && rows.length === 0 && (
        <Card>
          <p>No encontramos menús con esos filtros.</p>
        </Card>
      )}
      {rows.map((row) => (
        <Card key={row.id} className="space-y-2">
          <h3 className="font-bold wrap-anywhere">{row.name}</h3>
          <p className="text-small text-nf-gris-texto">
            {[
              row.category,
              row.hide_quantities ? "Complementario (sin cantidades)" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              aria-label={`${opened === row.id ? "Cerrar" : "Editar grilla de"} ${row.name}`}
              onClick={() => setOpened(opened === row.id ? null : row.id)}
            >
              {opened === row.id ? "Cerrar grilla" : "Editar grilla"}
            </Button>
            <Button
              variant="secondary"
              aria-label={`Editar datos de ${row.name}`}
              onClick={() => setEditing(row)}
            >
              Editar datos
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
          {opened === row.id && (
            <Grid client={client} organizationId={organizationId} menu={row} />
          )}
        </Card>
      ))}

      {editing && (
        <MenuForm
          key={editing === "nuevo" ? "nuevo" : editing.id}
          client={client}
          organizationId={organizationId}
          row={editing === "nuevo" ? null : editing}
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

function MenuForm({
  client,
  organizationId,
  row,
  onClose,
  onSaved,
}: {
  client: AuthClient;
  organizationId: string;
  row: Menu | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  return (
    <ClinicalTextForm
      label={row ? "Guardar cambios" : "Crear menú"}
      save={async (form) => {
        const name = optionalText(form, "name");
        if (!name) throw new FormValidationError("Ingresá el nombre del menú.");
        const content = {
          name,
          category: optionalText(form, "category"),
          hide_quantities: form.get("hide_quantities") === "on",
          notes: optionalText(form, "notes"),
          tags: parseTags(String(form.get("tags") ?? "")),
        };
        const result = row
          ? await client.from("weekly_menus").update(content).eq("id", row.id)
          : await client
              .from("weekly_menus")
              .insert({ ...content, organization_id: organizationId });
        if (result.error) throw result.error;
        await onSaved();
      }}
    >
      <h3 className="text-h3 font-bold">
        {row ? "Editar menú" : "Nuevo menú"}
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        <Input
          label="Nombre"
          name="name"
          defaultValue={row?.name ?? ""}
          required
        />
        <Input
          label="Categoría"
          name="category"
          defaultValue={row?.category ?? ""}
        />
      </div>
      <label className="flex min-h-touch items-center gap-2">
        <input
          type="checkbox"
          name="hide_quantities"
          defaultChecked={row?.hide_quantities ?? false}
        />
        Menú complementario: no mostrar ingredientes ni cantidades
      </label>
      <ClinicalText name="notes" label="Notas" value={row?.notes} />
      <Input
        label="Etiquetas (separadas por coma)"
        name="tags"
        defaultValue={row?.tags.join(", ") ?? ""}
      />
      <Button variant="secondary" onClick={onClose}>
        Cancelar
      </Button>
    </ClinicalTextForm>
  );
}

function Grid({
  client,
  organizationId,
  menu,
}: {
  client: AuthClient;
  organizationId: string;
  menu: Menu;
}) {
  const cache = useQueryClient();
  const queryKey = ["weekly-menu-items", menu.id];
  const [cell, setCell] = useState<{
    day: number;
    meal: string;
    label: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<string>();
  const [busy, setBusy] = useState(false);

  const items = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("weekly_menu_items")
        .select("*")
        .eq("weekly_menu_id", menu.id)
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const header = useQuery({
    queryKey: ["report-header", organizationId],
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("organizations")
        .select("report_header")
        .eq("id", organizationId)
        .abortSignal(signal)
        .single();
      if (error) throw error;
      return headerFromConfig(data.report_header);
    },
  });

  if (items.isPending) return <p role="status">Cargando grilla…</p>;
  if (!items.data) return <p role="alert">No pudimos cargar la grilla.</p>;
  const byKey = new Map<string, Item>(
    items.data.map((item) => [cellKey(item.day_of_week, item.meal_type), item]),
  );
  const current = cell ? byKey.get(cellKey(cell.day, cell.meal)) : undefined;

  async function saveCell(form: FormData) {
    if (!cell) return;
    const values: Cell = {
      preparation: optionalText(form, "preparation"),
      ingredients: optionalText(form, "ingredients"),
      notes: optionalText(form, "notes"),
    };
    const result = isEmptyCell(values)
      ? current
        ? await client.from("weekly_menu_items").delete().eq("id", current.id)
        : { error: null }
      : current
        ? await client
            .from("weekly_menu_items")
            .update(values)
            .eq("id", current.id)
        : await client.from("weekly_menu_items").insert({
            ...values,
            organization_id: organizationId,
            weekly_menu_id: menu.id,
            day_of_week: cell.day,
            meal_type: cell.meal,
          });
    if (result.error) {
      setFeedback("No pudimos guardar la celda.");
      return;
    }
    setFeedback(undefined);
    setCell(null);
    await cache.invalidateQueries({ queryKey });
  }

  async function exportPdf() {
    setBusy(true);
    setFeedback(undefined);
    try {
      const { menuPdf } = await import("./menu-pdf");
      const blob = await menuPdf({
        name: menu.name,
        category: menu.category,
        notes: menu.notes,
        hideQuantities: menu.hide_quantities,
        header: header.data ?? headerFromConfig(null),
        cells: byKey,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${menu.name}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setFeedback("No pudimos generar el PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-small">
          <caption className="sr-only">Grilla semanal de {menu.name}</caption>
          <thead>
            <tr>
              <th scope="col" className="p-2 text-left">
                Comida
              </th>
              {DAYS.map((day) => (
                <th key={day} scope="col" className="p-2 text-left">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MEALS.map(([meal, label]) => (
              <tr key={meal} className="border-t border-nf-linea align-top">
                <th scope="row" className="p-2 text-left">
                  {label}
                </th>
                {DAYS.map((day, index) => {
                  const lines = cellLines(
                    byKey.get(cellKey(index + 1, meal)),
                    menu.hide_quantities,
                  );
                  return (
                    <td key={day} className="p-1">
                      <button
                        type="button"
                        className="min-h-touch w-full rounded-control border border-nf-linea p-2 text-left"
                        aria-label={`${label} del ${day}: ${lines.length ? lines.join(". ") : "vacío"}. Editar`}
                        onClick={() =>
                          setCell({
                            day: index + 1,
                            meal,
                            label: `${label} · ${day}`,
                          })
                        }
                      >
                        {lines.length ? (
                          lines.map((line) => (
                            <span key={line} className="block">
                              {line}
                            </span>
                          ))
                        ) : (
                          <span className="text-nf-gris-texto">+</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {menu.hide_quantities && (
        <p className="text-small text-nf-gris-texto">
          Menú complementario: la vista y el PDF muestran solo la preparación.
          No escribas cantidades ahí.
        </p>
      )}
      {feedback && <p role="alert">{feedback}</p>}
      <Button
        variant="secondary"
        disabled={busy}
        onClick={() => void exportPdf()}
      >
        {busy ? "Generando…" : "Vista de impresión / PDF"}
      </Button>

      {cell && (
        <Dialog title={cell.label} open onClose={() => setCell(null)}>
          <ClinicalTextForm label="Guardar celda" save={saveCell}>
            <ClinicalText
              name="preparation"
              label="Preparación"
              value={current?.preparation}
            />
            <ClinicalText
              name="ingredients"
              label="Ingredientes"
              value={current?.ingredients}
            />
            <ClinicalText name="notes" label="Notas" value={current?.notes} />
            <p className="text-small text-nf-gris-texto">
              Si dejás todo vacío, se borra la celda.
            </p>
            <Button variant="secondary" onClick={() => setCell(null)}>
              Cancelar
            </Button>
          </ClinicalTextForm>
        </Dialog>
      )}
    </div>
  );
}
