import { useState } from "react";
import {
  UnsavedChangesDialog,
  useUnsavedChanges,
} from "../layout/unsaved-changes";
import { shortDate } from "./format";
import { Field, Loaded, ViewHead } from "./parts";
import { asText, usePatientRecord, useSaving } from "./record";
import type { PatientProps, Text } from "./record";

const areas = [
  ["requerimientos", "Requerimientos y objetivos nutricionales", 3],
  [
    "intercambios",
    "Distribución de intercambios por comida (según Garavaglia)",
    5,
  ],
  [
    "guia",
    "Etapa 1 · Guía de cantidades y equivalencias (g, medidas caseras, crudo/cocido)",
    6,
  ],
  ["platos", "Etapa 2 · Ejemplos de comidas y platos", 7],
  ["indicaciones", "Indicaciones para el paciente", 4],
] as const;
/** Lo que se imprime para el paciente: sin requerimientos ni distribución interna. */
const printed = ["guia", "platos", "indicaciones"];

export function Intercambios(props: PatientProps) {
  const record = usePatientRecord(props);
  return (
    <Loaded query={record.query}>
      {({ patient, history }) => (
        <PlanForm
          name={`${patient.first_name} ${patient.last_name}`}
          initial={asText(history?.intercambios)}
          save={record.save}
        />
      )}
    </Loaded>
  );
}

function PlanForm({
  name,
  initial,
  save,
}: {
  name: string;
  initial: Text;
  save: ReturnType<typeof usePatientRecord>["save"];
}) {
  const [values, setValues] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const saving = useSaving();
  const blocker = useUnsavedChanges(dirty);
  const bind = (key: string) => ({
    value: values[key] ?? "",
    onChange: (event: { target: { value: string } }) => {
      setValues((current) => ({ ...current, [key]: event.target.value }));
      setDirty(true);
    },
  });
  const link = /^https?:\/\//i.test(values.excel ?? "") ? values.excel : "";

  async function submit() {
    if (await saving.run(() => save({ intercambios: values }))) setDirty(false);
  }
  const saveButton = (label: string) => (
    <button type="button" disabled={saving.busy} onClick={() => void submit()}>
      {label}
    </button>
  );

  return (
    <section className="view">
      <ViewHead title="Intercambios + plan" />
      <div className="field-grid two" style={{ marginBottom: 20 }}>
        <div className="field">
          <label>Paciente seleccionado</label>
          <div className="readout">{name}</div>
        </div>
        <Field label="Última actualización">
          <input type="date" {...bind("actualizado")} />
        </Field>
        <Field label="Hipervínculo al Excel" className="span2">
          <input type="url" placeholder="https://..." {...bind("excel")} />
        </Field>
      </div>
      <div className="table-wrap no-print">
        <table className="data">
          <thead>
            <tr>
              <th>Paciente</th>
              <th>Fecha última actualización</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{name}</td>
              <td>
                {link ? (
                  <a href={link} target="_blank" rel="noopener noreferrer">
                    {values.actualizado
                      ? shortDate(values.actualizado)
                      : "Abrir Excel"}
                  </a>
                ) : (
                  shortDate(values.actualizado)
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="row-actions">{saveButton("Guardar link de Excel")}</div>
      <div className="helper-note" style={{ marginTop: 18 }}>
        El Excel de Garavaglia se vincula como referencia. Las cantidades se
        verifican con tus tablas originales antes de entregar un plan.
      </div>

      <div className="block" style={{ marginTop: 26 }}>
        <div className="block-title">Criterio profesional y planificación</div>
        <div className="field-grid two no-print">
          <Field label="VCT indicado (kcal/día)">
            <input type="number" min="0" {...bind("vct")} />
          </Field>
          <Field label="Fecha del plan">
            <input type="date" {...bind("fecha")} />
          </Field>
          {areas.map(([key, label, rows]) => (
            <Field key={key} label={label} className="span2">
              <textarea rows={rows} {...bind(key)} />
            </Field>
          ))}
        </div>
        <div className="print-only">
          <h2>Plan de alimentación · Lic. Roberta Dagnino</h2>
          <p>
            {name} · {shortDate(values.fecha)}
          </p>
          {areas
            .filter(([key]) => printed.includes(key) && values[key])
            .map(([key, label]) => (
              <div key={key}>
                <h3>{label}</h3>
                <div>{values[key]}</div>
              </div>
            ))}
        </div>
        <div className="row-actions">
          {saveButton("Guardar planificación")}
          <button
            type="button"
            className="ghost"
            onClick={() => window.print()}
          >
            Imprimir / guardar PDF del plan
          </button>
        </div>
        <p role="status">{saving.message}</p>
      </div>
      <UnsavedChangesDialog blocker={blocker} />
    </section>
  );
}
