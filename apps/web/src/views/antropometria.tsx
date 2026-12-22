import type { Tables } from "@nutrifree/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  UnsavedChangesDialog,
  useUnsavedChanges,
} from "../layout/unsaved-changes";
import { shortDate } from "./format";
import { Field, Loaded, ViewHead } from "./parts";
import { usePatientRecord, useSaving } from "./record";
import type { PatientProps, Text } from "./record";

/** Sitios de la proforma ISAK nivel 1, con los códigos que ya usa la base. */
const groups: [string, [string, string, string][]][] = [
  [
    "Básicos",
    [
      ["peso", "Peso", "kg"],
      ["talla", "Estatura", "cm"],
    ],
  ],
  [
    "Diámetros",
    [
      ["diametro_humero_biepicondilar", "Humeral", "cm"],
      ["diametro_femur_biepicondilar", "Femoral", "cm"],
    ],
  ],
  [
    "Perímetros",
    [
      ["perimetro_brazo_relajado", "Brazo relajado", "cm"],
      ["perimetro_brazo_flexionado_contraido", "Brazo flexionado", "cm"],
      ["perimetro_cintura_minima", "Cintura mínima", "cm"],
      ["perimetro_cadera_maxima", "Cadera máxima", "cm"],
      ["perimetro_pantorrilla_maxima", "Pantorrilla máxima", "cm"],
    ],
  ],
  [
    "Pliegues",
    [
      ["pliegue_triceps", "Tríceps", "mm"],
      ["pliegue_subescapular", "Subescapular", "mm"],
      ["pliegue_biceps", "Bíceps", "mm"],
      ["pliegue_cresta_iliaca", "Cresta ilíaca", "mm"],
      ["pliegue_supraespinal", "Supraespinal", "mm"],
      ["pliegue_abdominal", "Abdominal", "mm"],
      ["pliegue_muslo_anterior", "Muslo anterior", "mm"],
      ["pliegue_pantorrilla_medial", "Pantorrilla medial", "mm"],
    ],
  ],
];
const sites = groups.flatMap(([, entries]) => entries);
const sumSites = [
  "pliegue_triceps",
  "pliegue_subescapular",
  "pliegue_supraespinal",
  "pliegue_abdominal",
  "pliegue_muslo_anterior",
  "pliegue_pantorrilla_medial",
];
const activity = [
  ["A", "A · Sedentaria"],
  ["B", "B · Liviana"],
  ["C", "C · Moderada"],
  ["D", "D · Intensa"],
  ["E", "E · Extremada"],
];
const headerFields = [
  "assessed_on",
  "evaluation_number",
  "menstruation",
  "subject_number",
  "measurer_name",
  "recorder_name",
  "activity_level",
] as const;
const REPORT = "Informe antropométrico";

type Assessment = Tables<"anthropometry_assessments">;
type Measurement = Tables<"anthropometry_measurements">;

function derived(values: Text) {
  const n = (site: string) => Number((values[site] ?? "").replace(",", "."));
  const imc =
    n("peso") > 0 && n("talla") > 0
      ? (n("peso") / (n("talla") / 100) ** 2).toFixed(1)
      : "";
  const icc =
    n("perimetro_cintura_minima") > 0 && n("perimetro_cadera_maxima") > 0
      ? (n("perimetro_cintura_minima") / n("perimetro_cadera_maxima")).toFixed(
          2,
        )
      : "";
  const sum = sumSites.every((site) => n(site) > 0)
    ? sumSites.reduce((total, site) => total + n(site), 0).toFixed(1)
    : "";
  return { imc, icc, sum };
}

function valuesOf(assessment: Assessment, measurements: Measurement[]): Text {
  return Object.fromEntries(
    measurements
      .filter((entry) => entry.assessment_id === assessment.id)
      .map((entry) => [entry.site, entry.final_value?.toString() ?? ""]),
  );
}

export function Antropometria(props: PatientProps) {
  const { client, organizationId, patientId } = props;
  const cache = useQueryClient();
  const record = usePatientRecord(props);
  const queryKey = ["proforma", organizationId, patientId];
  const query = useQuery({
    queryKey,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const scope = { organization_id: organizationId, patient_id: patientId };
      const [assessments, measurements, documents] = await Promise.all([
        client
          .from("anthropometry_assessments")
          .select("*")
          .match(scope)
          .is("archived_at", null)
          .order("assessed_on")
          .order("created_at")
          .abortSignal(signal),
        client
          .from("anthropometry_measurements")
          .select("*")
          .match(scope)
          .is("archived_at", null)
          .abortSignal(signal),
        client
          .from("documents")
          .select("id, title, storage_path, document_date")
          .match(scope)
          .eq("document_type", "otro")
          .like("title", `${REPORT}%`)
          .not("confirmed_at", "is", null)
          .is("archived_at", null)
          .order("document_date")
          .abortSignal(signal),
      ]);
      const error = assessments.error ?? measurements.error ?? documents.error;
      if (error) throw error;
      return {
        assessments: assessments.data ?? [],
        measurements: measurements.data ?? [],
        documents: documents.data ?? [],
      };
    },
  });
  const [selected, setSelected] = useState({ id: "", version: 0 });
  const [notice, setNotice] = useState("");
  const refresh = () => cache.invalidateQueries({ queryKey });

  return (
    <Loaded query={record.query}>
      {({ patient, history }) => (
        <Loaded query={query}>
          {({ assessments, measurements, documents }) => {
            const current = assessments.find(
              (entry) => entry.id === selected.id,
            );
            const columns = Array.from(
              { length: Math.max(4, assessments.length) },
              (_, index) => assessments[index],
            );
            const open = (id: string) => {
              setNotice("");
              setSelected(({ version }) => ({ id, version: version + 1 }));
            };
            return (
              <section className="view">
                <ViewHead title="Antropometría · Proforma ISAK nivel 1" />
                <p className="helper-note no-print">
                  Completá solo las mediciones realizadas. Los cálculos de
                  composición corporal continúan en tu planilla externa.
                </p>
                <Proforma
                  key={`${selected.id}:${selected.version}`}
                  {...props}
                  name={`${patient.first_name} ${patient.last_name}`}
                  birthDate={patient.birth_date}
                  sex={history?.sex ?? ""}
                  assessment={current}
                  measurements={measurements}
                  nextNumber={assessments.length + 1}
                  notice={notice}
                  onSaved={async (id) => {
                    await refresh();
                    setNotice("Proforma guardada.");
                    setSelected(({ version }) => ({
                      id,
                      version: version + 1,
                    }));
                  }}
                  onNew={() => open("")}
                >
                  <h3 style={{ marginTop: 22 }}>
                    Evolución antropométrica · mediciones lado a lado
                  </h3>
                  <p className="helper-note">
                    Tocá «Editar» en una fecha para recuperar sus valores en el
                    formulario.
                  </p>
                  <div className="table-wrap">
                    <table className="data" style={{ minWidth: 780 }}>
                      <thead>
                        <tr>
                          <th>Medición</th>
                          {columns.map((entry, index) => (
                            <th key={entry?.id ?? index}>
                              {entry ? (
                                <>
                                  <div>{shortDate(entry.assessed_on)}</div>
                                  <button
                                    type="button"
                                    className="ghost"
                                    onClick={() => open(entry.id)}
                                  >
                                    Editar
                                  </button>
                                </>
                              ) : (
                                `Evaluación ${index + 1}`
                              )}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          ...groups,
                          [
                            "Resultados",
                            [
                              ["imc", "IMC", "kg/m²"],
                              ["icc", "Cintura/cadera", ""],
                              ["sum", "Suma 6 pliegues", "mm"],
                            ],
                          ] as (typeof groups)[number],
                        ].map(([group, entries]) => [
                          <tr key={group}>
                            <td
                              colSpan={columns.length + 1}
                              className="computed"
                            >
                              {group}
                            </td>
                          </tr>,
                          ...entries.map(([site, label, unit]) => (
                            <tr key={site}>
                              <td>
                                {label}
                                {unit && ` (${unit})`}
                              </td>
                              {columns.map((entry, index) => {
                                const values = entry
                                  ? valuesOf(entry, measurements)
                                  : {};
                                const all: Text = {
                                  ...values,
                                  ...derived(values),
                                };
                                return (
                                  <td key={entry?.id ?? index}>
                                    {all[site] || "—"}
                                  </td>
                                );
                              })}
                            </tr>
                          )),
                        ])}
                      </tbody>
                    </table>
                  </div>
                </Proforma>

                <h3 style={{ marginTop: 26 }}>Proformas anteriores</h3>
                <div className="table-wrap">
                  <table className="data" style={{ minWidth: 0 }}>
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Medición</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assessments.map((entry) => (
                        <tr key={entry.id}>
                          <td>{shortDate(entry.assessed_on)}</td>
                          <td>{entry.evaluation_number ?? "—"}</td>
                          <td>
                            <button
                              type="button"
                              className="ghost"
                              onClick={() => open(entry.id)}
                            >
                              Abrir / editar
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!assessments.length && (
                        <tr>
                          <td colSpan={3}>No hay proformas guardadas.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <Reports {...props} documents={documents} onSaved={refresh} />
              </section>
            );
          }}
        </Loaded>
      )}
    </Loaded>
  );
}

function Proforma({
  client,
  organizationId,
  patientId,
  name,
  birthDate,
  sex,
  assessment,
  measurements,
  nextNumber,
  notice,
  onSaved,
  onNew,
  children,
}: PatientProps & {
  name: string;
  birthDate: string;
  sex: string;
  assessment: Assessment | undefined;
  measurements: Measurement[];
  nextNumber: number;
  notice: string;
  onSaved: (id: string) => Promise<void>;
  onNew: () => void;
  children: React.ReactNode;
}) {
  const [id] = useState(() => assessment?.id ?? crypto.randomUUID());
  const [created, setCreated] = useState(Boolean(assessment));
  const [values, setValues] = useState<Text>(() => ({
    ...Object.fromEntries(
      headerFields.map((key) => [key, assessment?.[key]?.toString() ?? ""]),
    ),
    ...(assessment
      ? valuesOf(assessment, measurements)
      : {
          assessed_on: new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/Argentina/Buenos_Aires",
          }).format(new Date()),
          evaluation_number: String(nextNumber),
        }),
  }));
  const [dirty, setDirty] = useState(false);
  const saving = useSaving();
  const blocker = useUnsavedChanges(dirty);
  const readOnly = assessment?.status === "finalizada";
  const results = derived(values);
  const bind = (key: string) => ({
    value: values[key] ?? "",
    disabled: readOnly,
    onChange: (event: { target: { value: string } }) => {
      setValues((current) => ({ ...current, [key]: event.target.value }));
      setDirty(true);
    },
  });

  async function submit() {
    if (!values.assessed_on)
      return saving.setMessage("Indicá la fecha de evaluación.");
    const stored = new Map(
      measurements
        .filter((entry) => entry.assessment_id === id)
        .map((entry) => [entry.site, entry]),
    );
    const ok = await saving.run(async () => {
      const identity = {
        organization_id: organizationId,
        patient_id: patientId,
      };
      const fields = {
        assessed_on: values.assessed_on,
        evaluation_number: Number(values.evaluation_number) || null,
        menstruation: values.menstruation || null,
        subject_number: values.subject_number || null,
        measurer_name: values.measurer_name || null,
        recorder_name: values.recorder_name || null,
        activity_level: values.activity_level || null,
      };
      const saved = created
        ? await client
            .from("anthropometry_assessments")
            .update(fields)
            .match(identity)
            .eq("id", id)
            .select("id")
            .single()
        : await client
            .from("anthropometry_assessments")
            .insert({ id, ...identity, ...fields });
      if (saved.error) throw saved.error;
      setCreated(true);
      for (const [site] of sites) {
        const text = (values[site] ?? "").replace(",", ".");
        const value = text === "" ? null : Number(text);
        const previous = stored.get(site);
        if (previous ? previous.final_value === value : value === null)
          continue;
        const measured = {
          final_value: value,
          selection_procedure: value === null ? null : "manual",
        };
        const { error } = previous
          ? await client
              .from("anthropometry_measurements")
              .update(measured)
              .eq("id", previous.id)
          : await client.from("anthropometry_measurements").insert({
              ...identity,
              assessment_id: id,
              site,
              value_1: value,
              ...measured,
            });
        if (error) throw error;
      }
    });
    if (ok) {
      setDirty(false);
      await onSaved(id);
    }
  }

  const field = (key: string, label: string, type = "text") => (
    <Field label={label}>
      <input type={type} {...bind(key)} />
    </Field>
  );
  const readout = (label: string, value: string) => (
    <div className="field">
      <label>{label}</label>
      <div className="readout">{value || "—"}</div>
    </div>
  );

  return (
    <>
      <div className="field-grid two">
        {readout("Paciente seleccionado", name)}
        {field("assessed_on", "Fecha de evaluación", "date")}
        {field("evaluation_number", "Medición n.º", "number")}
        {readout("Fecha de nacimiento", shortDate(birthDate))}
        {readout("Sexo", sex)}
        {field("menstruation", "Fecha de menstruación (si corresponde)")}
        {field("subject_number", "Sujeto n.º")}
        {field("measurer_name", "Medidor")}
        {field("recorder_name", "Anotador")}
        <Field label="Nivel de actividad física (clasificación A–E, si se usa)">
          <select {...bind("activity_level")}>
            <option value="">—</option>
            {activity.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="no-print">{children}</div>

      <h3 style={{ marginTop: 24 }}>
        {assessment ? "Editar la evaluación" : "Cargar una evaluación"}
      </h3>
      {readOnly && (
        <p className="helper-note">Evaluación finalizada: solo lectura.</p>
      )}
      {groups.map(([group, entries]) => (
        <div key={group}>
          <h3 style={{ marginTop: 22 }}>{group}</h3>
          <div className="table-wrap" style={{ maxWidth: 740 }}>
            <table className="data" style={{ minWidth: 0 }}>
              <thead>
                <tr>
                  <th>Medición</th>
                  <th>Valor</th>
                  <th>Unidad</th>
                </tr>
              </thead>
              <tbody>
                {entries.map(([site, label, unit]) => (
                  <tr key={site}>
                    <td>{label}</td>
                    <td>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="—"
                        aria-label={`${label} (${unit})`}
                        style={{ width: 135 }}
                        {...bind(site)}
                      />
                    </td>
                    <td>{unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      <h3 style={{ marginTop: 22 }}>Resultados de la proforma</h3>
      <div className="field-grid two">
        {readout("IMC (kg/m²)", results.imc)}
        {readout("Índice cintura/cadera", results.icc)}
        {readout("Suma de 6 pliegues (mm)", results.sum)}
      </div>
      <div className="row-actions">
        <button
          type="button"
          disabled={readOnly || saving.busy}
          onClick={() => void submit()}
        >
          Guardar proforma
        </button>
        <button type="button" className="ghost" onClick={onNew}>
          Nueva proforma
        </button>
        <button type="button" className="ghost" onClick={() => window.print()}>
          Imprimir proforma
        </button>
      </div>
      <p role="status">{saving.message || notice}</p>
      <UnsavedChangesDialog blocker={blocker} />
    </>
  );
}

function Reports({
  client,
  patientId,
  documents,
  onSaved,
}: PatientProps & {
  documents: { id: string; title: string; storage_path: string }[];
  onSaved: () => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const saving = useSaving();

  async function upload() {
    if (!file || file.type !== "application/pdf")
      return saving.setMessage("Elegí un informe PDF.");
    if (file.size > 10 * 1024 * 1024)
      return saving.setMessage("El archivo supera los 10 MB.");
    await saving.run(async () => {
      const id = crypto.randomUUID();
      // Los tipos generados no admiten null en los parámetros opcionales de la RPC.
      const none = null as unknown as string;
      const registered = await client.rpc("registrar_version_documento", {
        p_id: id,
        p_patient_id: patientId,
        p_document_type: "otro",
        p_title: `${REPORT} · ${file.name}`,
        p_document_date: new Intl.DateTimeFormat("en-CA", {
          timeZone: "America/Argentina/Buenos_Aires",
        }).format(new Date()),
        p_consultation_id: none,
        p_study_id: none,
        p_observations: none,
        p_size: file.size,
        p_mime: file.type,
        p_previous_version_id: none,
      });
      if (registered.error) throw registered.error;
      const stored = await client.storage
        .from("patient-files")
        .upload(registered.data, file, {
          contentType: file.type,
          upsert: false,
        });
      if (stored.error) throw stored.error;
      const confirmed = await client.rpc("confirmar_adjunto_consulta", {
        p_document_id: id,
      });
      if (confirmed.error) throw confirmed.error;
      await onSaved();
    }, "Informe PDF guardado.");
  }

  async function open(path: string) {
    const { data, error } = await client.storage
      .from("patient-files")
      .createSignedUrl(path, 60);
    if (error) return saving.setMessage("No pudimos abrir el informe.");
    window.location.assign(data.signedUrl);
  }

  return (
    <div className="no-print">
      <h3 style={{ marginTop: 26 }}>Informe antropométrico final (PDF)</h3>
      <p className="helper-note">
        Adjuntá el informe final que preparaste a partir de tu Excel.
      </p>
      <input
        type="file"
        accept="application/pdf"
        aria-label="Informe PDF"
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
      <button
        type="button"
        disabled={saving.busy}
        onClick={() => void upload()}
      >
        Guardar informe PDF
      </button>
      <p role="status">{saving.message}</p>
      {documents.map((entry) => (
        <p key={entry.id}>
          <button
            type="button"
            className="ghost"
            onClick={() => void open(entry.storage_path)}
          >
            Abrir {entry.title}
          </button>
        </p>
      ))}
    </div>
  );
}
