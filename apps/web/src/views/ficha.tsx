import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import {
  UnsavedChangesDialog,
  useUnsavedChanges,
} from "../layout/unsaved-changes";
import { age, bmi } from "./format";
import { Field, Loaded, ViewHead } from "./parts";
import { asText, usePatientRecord, useSaving } from "./record";
import type { PatientProps, Text } from "./record";

/** Campos con columna propia; el resto se guarda en clinical_histories.ficha. */
const columns = {
  sexo: "sex",
  motivo: "consultation_reason",
  objetivo: "patient_goal",
  contexto: "family_work_context",
} as const;
const personal = ["nombre", "apellido", "fnac", "telefono"];

export function Ficha(props: PatientProps) {
  const record = usePatientRecord(props);
  return (
    <Loaded query={record.query}>
      {({ patient, history }) => (
        <FichaForm
          {...props}
          save={record.save}
          initial={{
            ...asText(history?.ficha),
            nombre: patient.first_name,
            apellido: patient.last_name,
            fnac: patient.birth_date,
            telefono: patient.phone ?? "",
            sexo: history?.sex ?? "",
            motivo: history?.consultation_reason ?? "",
            objetivo: history?.patient_goal ?? "",
            contexto: history?.family_work_context ?? "",
          }}
        />
      )}
    </Loaded>
  );
}

function FichaForm({
  client,
  organizationId,
  patientId,
  initial,
  save,
}: PatientProps & {
  initial: Text;
  save: ReturnType<typeof usePatientRecord>["save"];
}) {
  const cache = useQueryClient();
  const [values, setValues] = useState<Text>(initial);
  const [dirty, setDirty] = useState(false);
  const saving = useSaving();
  const blocker = useUnsavedChanges(dirty);
  const years = age(values.fnac ?? "");

  async function submit() {
    if (!values.nombre?.trim() || !values.apellido?.trim() || !values.fnac) {
      saving.setMessage("Completá nombre, apellido y fecha de nacimiento.");
      return;
    }
    const ok = await saving.run(async () => {
      const { error } = await client
        .from("patients")
        .update({
          first_name: values.nombre.trim(),
          last_name: values.apellido.trim(),
          birth_date: values.fnac,
          phone: values.telefono?.trim() || null,
        })
        .eq("organization_id", organizationId)
        .eq("id", patientId)
        .select("id")
        .single();
      if (error) throw error;
      const ficha = Object.fromEntries(
        Object.entries(values).filter(
          ([key]) => !personal.includes(key) && !(key in columns),
        ),
      );
      await save({
        ficha,
        ...Object.fromEntries(
          Object.entries(columns).map(([field, column]) => [
            column,
            values[field]?.trim() || null,
          ]),
        ),
      });
      await cache.invalidateQueries({
        queryKey: ["patient-context", organizationId, patientId],
      });
    }, "Ficha guardada.");
    if (ok) setDirty(false);
  }

  function bind(name: string) {
    return {
      value: values[name] ?? "",
      onChange: (event: { target: { value: string } }) => {
        setValues((current) => ({ ...current, [name]: event.target.value }));
        setDirty(true);
      },
    };
  }
  const input = (
    name: string,
    label: string,
    type = "text",
    className = "",
    step?: string,
  ) => (
    <Field label={label} className={className}>
      <input type={type} step={step} {...bind(name)} />
    </Field>
  );
  const area = (name: string, label: string, className = "") => (
    <Field label={label} className={className}>
      <textarea {...bind(name)} />
    </Field>
  );
  const readout = (label: string, value: string) => (
    <div className="field">
      <label>{label}</label>
      <div className="readout">{value || "—"}</div>
    </div>
  );
  const modules = [
    ["evolucion", "Evolución", "Una fila por control"],
    ["intercambios", "Intercambios / plan", "Cálculo + distribución"],
    ["antropometria", "Antropometría", "Opcional"],
    ["estudios", "Estudios", "Laboratorios"],
    ["carnet", "Carnet PDF", "WhatsApp / impresión"],
    ["consultas", "Consultas", "Historial de consultas"],
    ["documentos", "Documentos", "Archivos del paciente"],
    ["planes", "Planes", "Planes alimentarios"],
  ];

  return (
    <section className="view">
      <ViewHead title="Ficha única del paciente">
        <button
          type="button"
          disabled={saving.busy}
          onClick={() => void submit()}
        >
          {saving.busy ? "Guardando…" : "Guardar"}
        </button>
      </ViewHead>
      <p role="status">{saving.message}</p>

      <div className="block">
        <div className="block-title">1 · Datos del paciente</div>
        <div className="field-grid">
          {input("nombre", "Nombre")}
          {input("apellido", "Apellido")}
          {input("fnac", "Fecha nacimiento", "date")}
          {readout("Edad", years === null ? "" : `${years} años`)}
          {input("telefono", "Teléfono")}
          <Field label="Sexo">
            <select {...bind("sexo")}>
              <option value="">—</option>
              {[...new Set(["Femenino", "Masculino", "Otro", initial.sexo])]
                .filter(Boolean)
                .map((option) => (
                  <option key={option}>{option}</option>
                ))}
            </select>
          </Field>
          {input("talla_hab", "Talla habitual (m)", "number", "", "0.01")}
          {input("peso_hab", "Peso habitual (kg)", "number", "", "0.1")}
          {area("motivo", "Motivo de consulta", "span3")}
        </div>
      </div>

      <div className="block">
        <div className="block-title">2 · Información clínica</div>
        <div className="field-grid two">
          {area("antecedentes", "Antecedentes / diagnósticos", "span2")}
          {area("medicacion", "Medicación y suplementos", "span2")}
          {area("labs", "Laboratorios / estudios relevantes", "span2")}
          {area("sintomas", "Síntomas / observaciones clínicas", "span2")}
        </div>
      </div>

      <div className="block">
        <div className="block-title">3 · Evaluación actual</div>
        <div className="field-grid">
          {input("fecha_eval", "Fecha", "date")}
          {input("peso_act", "Peso actual (kg)", "number", "", "0.1")}
          {input("talla_act", "Talla actual (m)", "number", "", "0.01")}
          {readout("IMC", bmi(values.peso_act, values.talla_act))}
          {input("actividad", "Actividad física", "text", "span2")}
          {input("objetivo", "Objetivo", "text", "span2")}
          {input("grasa", "% grasa", "number", "", "0.1")}
          {input("musculo", "% músculo", "number", "", "0.1")}
          {input("visceral", "Grasa visceral", "number", "", "0.1")}
          {input("cintura", "Cintura (cm)", "number", "", "0.1")}
          {input("opcional", "Dato opcional")}
        </div>
        <div className="helper-note">
          La talla habitual queda como dato base. Si el paciente está creciendo,
          podés actualizar la talla en cada control y el IMC se recalcula con el
          peso y la talla de esa fecha.
        </div>
      </div>

      <div className="block">
        <div className="block-title">4 · Hábitos y alimentación</div>
        <div className="field-grid two">
          {area(
            "recordatorio",
            "Recordatorio de 24 horas / alimentación habitual",
            "span2",
          )}
          {area("horarios", "Horarios y organización de comidas")}
          {area("preferencias", "Preferencias, rechazos y restricciones")}
          {input("hidratacion", "Hidratación")}
          {input("sueno", "Sueño y descanso")}
          {area(
            "contexto",
            "Contexto social, laboral y barreras para el tratamiento",
            "span2",
          )}
        </div>
      </div>

      <div className="block">
        <div className="block-title">5 · Más módulos</div>
        <div className="module-grid">
          {modules.map(([path, title, detail]) => (
            <Link
              key={path}
              className="module-card"
              to={`/pacientes/${patientId}/${path}`}
            >
              <h3>{title}</h3>
              <p>{detail}</p>
            </Link>
          ))}
        </div>
      </div>
      <div className="io-bar">
        Los datos de esta ficha alimentan Evolución y Carnet.
      </div>
      <UnsavedChangesDialog blocker={blocker} />
    </section>
  );
}
