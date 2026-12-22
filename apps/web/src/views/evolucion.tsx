import { useState } from "react";
import {
  UnsavedChangesDialog,
  useUnsavedChanges,
} from "../layout/unsaved-changes";
import { bmi, weightChanges } from "./format";
import { Loaded, ViewHead } from "./parts";
import { asRows, asText, usePatientRecord, useSaving } from "./record";
import type { PatientProps, Text } from "./record";

const before = [
  ["fecha", "Fecha", "date", 140],
  ["peso", "Peso kg", "number", 72],
  ["talla", "Talla m", "number", 68],
] as const;
const after = [
  ["grasa", "% grasa", "number", 66],
  ["cintura", "Cintura cm", "number", 72],
  ["musculo", "% músculo", "number", 66],
  ["visceral", "Grasa visceral", "number", 66],
  ["basal", "Req. basal kcal", "number", 80],
  ["adherencia", "Adherencia 1-10", "number", 60],
  ["hambre", "Hambre", "text", 80],
  ["actividad", "Actividad física", "text", 110],
  ["medic", "Cambios medic./supl.", "text", 130],
  ["obs", "Observaciones", "text", 160],
] as const;

export function Evolucion(props: PatientProps) {
  const record = usePatientRecord(props);
  return (
    <Loaded query={record.query}>
      {({ patient, history }) => (
        <EvolucionTable
          name={`${patient.first_name} ${patient.last_name}`}
          ficha={asText(history?.ficha)}
          initial={asRows(history?.evolucion)}
          save={record.save}
        />
      )}
    </Loaded>
  );
}

function EvolucionTable({
  name,
  ficha,
  initial,
  save,
}: {
  name: string;
  ficha: Text;
  initial: Text[];
  save: ReturnType<typeof usePatientRecord>["save"];
}) {
  const [rows, setRows] = useState<Text[]>(initial);
  const [dirty, setDirty] = useState(false);
  const saving = useSaving();
  const blocker = useUnsavedChanges(dirty);
  const changes = weightChanges(rows.map((row) => row.peso));

  function change(next: Text[]) {
    setRows(next);
    setDirty(true);
  }
  const lastHeight = () => rows.at(-1)?.talla || ficha.talla_hab || "";

  function fromFicha() {
    change([
      ...rows,
      {
        fecha: ficha.fecha_eval ?? "",
        peso: ficha.peso_act || ficha.peso_hab || "",
        talla: ficha.talla_act || ficha.talla_hab || "",
        grasa: ficha.grasa ?? "",
        cintura: ficha.cintura ?? "",
        musculo: ficha.musculo ?? "",
        visceral: ficha.visceral ?? "",
        actividad: ficha.actividad ?? "",
      },
    ]);
  }

  const cell = (
    row: Text,
    index: number,
    [key, label, type, width]: readonly [string, string, string, number],
  ) => (
    <td key={key}>
      <input
        type={type}
        step={type === "number" ? "any" : undefined}
        aria-label={`${label}, control ${index + 1}`}
        style={{ width }}
        value={row[key] ?? ""}
        onChange={(event) =>
          change(
            rows.map((entry, i) =>
              i === index ? { ...entry, [key]: event.target.value } : entry,
            ),
          )
        }
      />
    </td>
  );

  return (
    <section className="view">
      <ViewHead title="Evolución del paciente">
        <button
          type="button"
          disabled={saving.busy || !dirty}
          onClick={async () => {
            if (await saving.run(() => save({ evolucion: rows })))
              setDirty(false);
          }}
        >
          Guardar
        </button>
      </ViewHead>
      <div className="field-grid two" style={{ marginBottom: 20 }}>
        <div className="field">
          <label>Paciente</label>
          <div className="readout">{name}</div>
        </div>
        <div className="field">
          <label>Talla base</label>
          <div className="readout">
            {ficha.talla_hab ? `${ficha.talla_hab} m` : "—"}
          </div>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              {before.map(([, label]) => (
                <th key={label}>{label}</th>
              ))}
              <th>IMC</th>
              <th>Cambio kg</th>
              {after.map(([, label]) => (
                <th key={label}>{label}</th>
              ))}
              <th aria-label="Eliminar" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {before.map((column) => cell(row, index, column))}
                <td className="computed">{bmi(row.peso, row.talla) || "—"}</td>
                <td className="computed">{changes[index] || "—"}</td>
                {after.map((column) => cell(row, index, column))}
                <td>
                  <button
                    type="button"
                    className="ghost"
                    aria-label={`Eliminar control ${index + 1}`}
                    onClick={() => {
                      if (window.confirm("¿Eliminar este control?"))
                        change(rows.filter((_, i) => i !== index));
                    }}
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row-actions">
        <button
          type="button"
          onClick={() => change([...rows, { talla: lastHeight() }])}
        >
          + Agregar control
        </button>
        <button type="button" className="ghost" onClick={fromFicha}>
          Traer talla / peso de la ficha
        </button>
      </div>
      <p role="status">{saving.message}</p>
      <div className="helper-note" style={{ marginTop: 18 }}>
        En cada consulta completás una sola fila y tocás Guardar. El IMC y el
        cambio de peso se calculan solos.
      </div>
      <UnsavedChangesDialog blocker={blocker} />
    </section>
  );
}
