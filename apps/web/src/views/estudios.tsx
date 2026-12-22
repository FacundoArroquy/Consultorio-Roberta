import { useState } from "react";
import { shortDate } from "./format";
import { Field, Loaded, ViewHead } from "./parts";
import { asLabs, usePatientRecord, useSaving } from "./record";
import type { LabRecord, PatientProps, Text } from "./record";

const parameters = [
  "Glucemia",
  "Colesterol total",
  "Colesterol HDL",
  "Colesterol LDL",
  "Triglicéridos",
  "Ácido úrico",
  "Hemoglobina",
  "Hematocrito",
  "Ferritina",
  "Vitamina D",
  "TSH",
  "Antitransglutaminasa (tTG)",
  "Antiendomisio (EMA)",
];

export function Estudios(props: PatientProps) {
  const record = usePatientRecord(props);
  return (
    <Loaded query={record.query}>
      {({ patient, history }) => (
        <Laboratory
          name={`${patient.first_name} ${patient.last_name}`}
          records={asLabs(history?.laboratorio)}
          save={record.save}
        />
      )}
    </Loaded>
  );
}

function Laboratory({
  name,
  records,
  save,
}: {
  name: string;
  records: LabRecord[];
  save: ReturnType<typeof usePatientRecord>["save"];
}) {
  const [editing, setEditing] = useState<number | null>(null);
  const [date, setDate] = useState("");
  const [values, setValues] = useState<Text>({});
  const [other, setOther] = useState({ name: "", value: "" });
  const saving = useSaving();

  function reset() {
    setEditing(null);
    setDate("");
    setValues({});
    setOther({ name: "", value: "" });
  }
  function edit(index: number) {
    const { fecha, valores } = records[index];
    setEditing(index);
    setDate(fecha);
    setValues(valores);
    setOther({ name: "", value: "" });
    saving.setMessage("");
  }

  async function submit() {
    const entries = Object.entries({
      ...values,
      ...(other.name.trim() ? { [other.name.trim()]: other.value } : {}),
    }).filter(([, value]) => value.trim());
    if (!date) return saving.setMessage("Indicá la fecha del análisis.");
    if (!entries.length)
      return saving.setMessage("Completá al menos un resultado.");
    const next = { fecha: date, valores: Object.fromEntries(entries) };
    const all =
      editing === null
        ? [...records, next]
        : records.map((entry, i) => (i === editing ? next : entry));
    if (
      await saving.run(
        () => save({ laboratorio: all }),
        "Laboratorio guardado.",
      )
    )
      reset();
  }

  const columns = records
    .map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const keys = [
    ...new Set([
      ...parameters,
      ...columns.flatMap((entry) => Object.keys(entry.valores)),
    ]),
  ].filter((key) => columns.some((entry) => entry.valores[key]));
  // Los análisis propios ya cargados en la fecha editada también se pueden corregir.
  const fields = [
    ...parameters,
    ...Object.keys(values).filter((key) => !parameters.includes(key)),
  ];

  return (
    <section className="view">
      <ViewHead title="Laboratorio nutricional" />
      <div className="field-grid two">
        <div className="field">
          <label>Paciente</label>
          <div className="readout">{name}</div>
        </div>
        <Field label="Fecha del análisis">
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
      </div>
      <p className="helper-note">
        Completá solo los valores que te interesen. Incluí la unidad tal como
        figura en el informe.
      </p>
      <div className="table-wrap" style={{ maxWidth: 750 }}>
        <table className="data" style={{ minWidth: 0 }}>
          <thead>
            <tr>
              <th>Parámetro</th>
              <th>Resultado y unidad</th>
            </tr>
          </thead>
          <tbody>
            {fields.map((key) => (
              <tr key={key}>
                <td>{key}</td>
                <td>
                  <input
                    aria-label={key}
                    placeholder="Valor y unidad"
                    value={values[key] ?? ""}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [key]: event.target.value,
                      }))
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="field-grid two" style={{ marginTop: 14 }}>
        <Field label="Otro análisis (nombre)">
          <input
            placeholder="Ej.: insulina"
            value={other.name}
            onChange={(event) =>
              setOther({ ...other, name: event.target.value })
            }
          />
        </Field>
        <Field label="Resultado y unidad">
          <input
            value={other.value}
            onChange={(event) =>
              setOther({ ...other, value: event.target.value })
            }
          />
        </Field>
      </div>
      <div className="row-actions">
        <button
          type="button"
          disabled={saving.busy}
          onClick={() => void submit()}
        >
          Guardar laboratorio
        </button>
        <button type="button" className="ghost" onClick={reset}>
          Nuevo análisis
        </button>
      </div>
      <p role="status">{saving.message}</p>

      <h3 style={{ marginTop: 26 }}>Evolución de laboratorio</h3>
      <p className="helper-note">
        Cada fecha es un análisis guardado. Un guion indica que ese parámetro no
        fue informado.
      </p>
      {columns.length === 0 ? (
        <p>Todavía no hay análisis cargados.</p>
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Parámetro</th>
                {columns.map((entry) => (
                  <th key={entry.index}>
                    <div>{shortDate(entry.fecha)}</div>
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => edit(entry.index)}
                    >
                      Editar
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {keys.map((key) => (
                <tr key={key}>
                  <td>{key}</td>
                  {columns.map((entry) => (
                    <td key={entry.index}>{entry.valores[key] || "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
