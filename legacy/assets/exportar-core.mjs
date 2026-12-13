// Lógica pura del exportador del prototipo (T9.1). Sin acceso al DOM: se prueba con vitest.
// El JSON que genera contiene datos reales de pacientes: nunca entra al repositorio.

export const EXPORT_FORMAT = "consultorio-export";
export const EXPORT_VERSION = 1;
export const LS_PREFIX = "consultorio";
export const REMOTE_TABLES = ["patients", "consultations", "evolution_rows", "events"];
const PAGE_SIZE = 1000;

/** Todo lo que el prototipo guardó en localStorage; el JSON se conserva parseado, lo demás como texto. */
export function collectLocalStorage(storage) {
  const result = {};
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key || !key.startsWith(LS_PREFIX)) continue;
    const raw = storage.getItem(key);
    try {
      result[key] = JSON.parse(raw);
    } catch {
      result[key] = raw;
    }
  }
  return result;
}

/** Lee una tabla de PostgREST completa, de a páginas. Prueba el nombre actual y el renombrado `legacy_`. */
export async function fetchTable({ fetchFn, restUrl, anonKey, table }) {
  let lastError = null;
  for (const name of [table, `legacy_${table}`]) {
    const rows = [];
    let failed = false;
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const response = await fetchFn(`${restUrl}/${name}?select=*&limit=${PAGE_SIZE}&offset=${offset}`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      });
      if (!response.ok) {
        lastError = `${name}: HTTP ${response.status}`;
        failed = true;
        break;
      }
      const page = await response.json();
      rows.push(...page);
      if (page.length < PAGE_SIZE) break;
    }
    if (!failed) return { table: name, rows, error: null };
  }
  return { table, rows: [], error: lastError };
}

export function normalizeRestUrl(url) {
  const clean = String(url ?? "").trim().replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
  return /^https:\/\/[^\s/]+$/.test(clean) ? `${clean}/rest/v1` : "";
}

export async function fetchRemote({ fetchFn, url, anonKey }) {
  const restUrl = normalizeRestUrl(url);
  if (!restUrl || !anonKey.trim()) throw new Error("Falta la URL del proyecto o la clave.");
  const tables = {};
  const errors = {};
  for (const table of REMOTE_TABLES) {
    const result = await fetchTable({ fetchFn, restUrl, anonKey: anonKey.trim(), table });
    tables[table] = result.rows;
    if (result.error) errors[table] = result.error;
  }
  return { tables, errors };
}

const asArray = (value) => (Array.isArray(value) ? value : []);

export function buildExport({ localStorage = {}, studies = [], remote = null, now = new Date() }) {
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exported_at: now.toISOString(),
    localStorage,
    indexedDb: { consultorioEstudios: studies },
    supabase: remote ? { tables: remote.tables, errors: remote.errors } : null,
  };
}

/** Conteos para mostrar antes de descargar: sin contenido clínico. */
export function summarize(payload) {
  const local = payload.localStorage ?? {};
  const patients = asArray(local.consultorioPacientes);
  const tables = payload.supabase?.tables ?? {};
  const files = asArray(payload.indexedDb?.consultorioEstudios);
  return {
    pacientesNavegador: patients.length,
    consultasNavegador: patients.reduce((sum, patient) => sum + asArray(patient?.consultas).length, 0),
    eventosNavegador: asArray(local.consultorioEventos).length,
    archivosEstudios: files.length,
    pacientesNube: asArray(tables.patients).length,
    consultasNube: asArray(tables.consultations).length,
    filasEvolucionNube: asArray(tables.evolution_rows).length,
    eventosNube: asArray(tables.events).length,
    erroresNube: Object.keys(payload.supabase?.errors ?? {}).length,
  };
}

export function isEmptyExport(summary) {
  return Object.entries(summary)
    .filter(([key]) => key !== "erroresNube")
    .every(([, value]) => value === 0);
}

export function exportFileName(now = new Date()) {
  const stamp = now.toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
  return `consultorio-export-${stamp}.json`;
}
