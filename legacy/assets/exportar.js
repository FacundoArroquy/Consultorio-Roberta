import {
  buildExport,
  collectLocalStorage,
  exportFileName,
  fetchRemote,
  isEmptyExport,
  summarize,
} from "./exportar-core.mjs";

const $ = (id) => document.getElementById(id);
const labels = {
  pacientesNavegador: "Pacientes en este navegador",
  consultasNavegador: "Consultas en este navegador",
  eventosNavegador: "Turnos en este navegador",
  archivosEstudios: "Archivos de estudios",
  pacientesNube: "Pacientes en la nube",
  consultasNube: "Consultas en la nube",
  filasEvolucionNube: "Filas de evolución en la nube",
  eventosNube: "Turnos en la nube",
  erroresNube: "Tablas de la nube con error",
};

let localStorageData = {};
let studies = [];
let remote = null;

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function readStudies(includeFiles) {
  return new Promise((resolve) => {
    if (!("indexedDB" in window)) return resolve([]);
    const open = indexedDB.open("consultorioEstudios");
    open.onerror = () => resolve([]);
    open.onupgradeneeded = () => {
      open.transaction.abort();
      resolve([]);
    };
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains("files")) {
        db.close();
        return resolve([]);
      }
      const request = db.transaction("files", "readonly").objectStore("files").getAll();
      request.onerror = () => {
        db.close();
        resolve([]);
      };
      request.onsuccess = async () => {
        db.close();
        const rows = [];
        for (const item of request.result) {
          const { blob, file, data, ...meta } = item;
          const content = blob ?? file ?? data;
          const entry = { ...meta };
          if (includeFiles && content instanceof Blob) entry.base64 = await blobToBase64(content);
          rows.push(entry);
        }
        resolve(rows);
      };
    };
  });
}

function payload() {
  return buildExport({ localStorage: localStorageData, studies, remote });
}

function render() {
  const data = payload();
  const summary = summarize(data);
  const body = $("summary").querySelector("tbody");
  body.replaceChildren(
    ...Object.entries(summary).map(([key, value]) => {
      const row = document.createElement("tr");
      const name = document.createElement("td");
      const count = document.createElement("td");
      name.textContent = labels[key];
      count.textContent = String(value);
      row.append(name, count);
      return row;
    }),
  );
  $("summary").hidden = false;
  const empty = isEmptyExport(summary);
  $("download").disabled = empty;
  $("status").textContent = empty
    ? "No encontramos datos del prototipo. Probá desde el navegador donde cargabas los pacientes."
    : "Revisá los números. Si coinciden con lo que esperás, descargá el archivo.";
}

$("readBrowser").addEventListener("click", async () => {
  $("status").textContent = "Leyendo este navegador…";
  localStorageData = collectLocalStorage(window.localStorage);
  studies = await readStudies($("includeFiles").checked);
  render();
});

$("readRemote").addEventListener("click", async () => {
  $("status").textContent = "Leyendo la nube…";
  try {
    remote = await fetchRemote({ fetchFn: fetch, url: $("remoteUrl").value, anonKey: $("remoteKey").value });
    render();
  } catch (error) {
    $("status").textContent = error instanceof Error ? error.message : "No pudimos leer la nube.";
  }
});

$("download").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(payload(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = exportFileName();
  link.click();
  URL.revokeObjectURL(url);
  $("status").textContent =
    "Listo. Guardá el archivo en un lugar privado y no lo subas al repositorio. Cuando termines de migrar, borrá los datos del navegador.";
});
