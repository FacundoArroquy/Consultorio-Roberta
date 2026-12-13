export type TemplateFilters = { text: string; tag: string };

type Searchable = {
  name: string;
  category: string | null;
  objective: string | null;
  tags: string[];
};

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function matchesTemplate(row: Searchable, filters: TemplateFilters) {
  if (filters.tag && !row.tags.includes(filters.tag)) return false;
  const text = normalize(filters.text.trim());
  if (!text) return true;
  return [row.name, row.category ?? "", row.objective ?? "", ...row.tags].some(
    (field) => normalize(field).includes(text),
  );
}

/** "Celiaquía, sin TACC" → ["celiaquía", "sin tacc"]; sin repetidos y hasta 20. */
export function parseTags(raw: string) {
  return [
    ...new Set(
      raw
        .split(",")
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean)
        .map((tag) => tag.slice(0, 40)),
    ),
  ].slice(0, 20);
}
