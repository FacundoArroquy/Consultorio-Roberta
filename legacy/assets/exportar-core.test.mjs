import { describe, expect, it } from "vitest";
import {
  buildExport,
  collectLocalStorage,
  exportFileName,
  fetchRemote,
  isEmptyExport,
  normalizeRestUrl,
  summarize,
} from "./exportar-core.mjs";

function fakeStorage(entries) {
  const keys = Object.keys(entries);
  return { length: keys.length, key: (index) => keys[index], getItem: (key) => entries[key] };
}

describe("exportador del prototipo", () => {
  it("toma solo las claves del consultorio y conserva el JSON parseado", () => {
    const storage = fakeStorage({
      consultorioPacientes: JSON.stringify([{ id: "1", consultas: [{}, {}] }]),
      consultorioPacienteActivo: "1",
      otraApp: "x",
    });
    expect(collectLocalStorage(storage)).toEqual({
      consultorioPacientes: [{ id: "1", consultas: [{}, {}] }],
      consultorioPacienteActivo: 1,
    });
  });

  it("deja como texto lo que no es JSON", () => {
    expect(collectLocalStorage(fakeStorage({ consultorioX: "hola" }))).toEqual({ consultorioX: "hola" });
  });

  it("normaliza la URL del proyecto y rechaza las que no son https", () => {
    expect(normalizeRestUrl("https://abc.supabase.co/")).toBe("https://abc.supabase.co/rest/v1");
    expect(normalizeRestUrl("https://abc.supabase.co/rest/v1")).toBe("https://abc.supabase.co/rest/v1");
    expect(normalizeRestUrl("http://abc.supabase.co")).toBe("");
    expect(normalizeRestUrl("")).toBe("");
  });

  it("cuenta lo exportado sin mirar contenido clínico", () => {
    const payload = buildExport({
      localStorage: {
        consultorioPacientes: [{ consultas: [{}, {}] }, { consultas: [] }],
        consultorioEventos: [{}],
      },
      studies: [{ id: "a" }],
      remote: { tables: { patients: [{}, {}, {}], consultations: [], evolution_rows: [{}], events: [] }, errors: {} },
      now: new Date("2026-12-13T15:30:00Z"),
    });
    expect(summarize(payload)).toEqual({
      pacientesNavegador: 2,
      consultasNavegador: 2,
      eventosNavegador: 1,
      archivosEstudios: 1,
      pacientesNube: 3,
      consultasNube: 0,
      filasEvolucionNube: 1,
      eventosNube: 0,
      erroresNube: 0,
    });
    expect(payload.format).toBe("consultorio-export");
    expect(payload.exported_at).toBe("2026-12-13T15:30:00.000Z");
  });

  it("detecta una exportación vacía", () => {
    expect(isEmptyExport(summarize(buildExport({})))).toBe(true);
  });

  it("nombra el archivo con fecha y hora", () => {
    expect(exportFileName(new Date("2026-12-13T15:30:00Z"))).toBe("consultorio-export-20261213-1530.json");
  });

  it("lee las 4 tablas, pagina y prueba el nombre legacy_", async () => {
    const calls = [];
    const big = Array.from({ length: 1000 }, (_, id) => ({ id }));
    const fetchFn = async (url) => {
      calls.push(url);
      if (url.includes("/events?")) return { ok: false, status: 404, json: async () => [] };
      if (url.includes("/legacy_events?")) return { ok: true, json: async () => [{ id: "e" }] };
      if (url.includes("/patients?") && url.includes("offset=0")) return { ok: true, json: async () => big };
      if (url.includes("/patients?")) return { ok: true, json: async () => [{ id: "ultimo" }] };
      return { ok: true, json: async () => [] };
    };
    const { tables, errors } = await fetchRemote({ fetchFn, url: "https://abc.supabase.co", anonKey: "k" });
    expect(tables.patients).toHaveLength(1001);
    expect(tables.events).toEqual([{ id: "e" }]);
    expect(errors).toEqual({});
    expect(calls.some((url) => url.includes("/legacy_events?"))).toBe(true);
  });

  it("informa el error si ninguna tabla responde y exige URL y clave", async () => {
    const fetchFn = async () => ({ ok: false, status: 401, json: async () => [] });
    const { errors } = await fetchRemote({ fetchFn, url: "https://abc.supabase.co", anonKey: "k" });
    expect(Object.keys(errors)).toHaveLength(4);
    await expect(fetchRemote({ fetchFn, url: "", anonKey: "k" })).rejects.toThrow();
  });
});
