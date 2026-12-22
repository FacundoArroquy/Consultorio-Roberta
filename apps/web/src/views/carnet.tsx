import { useState } from "react";
import { bmi, shortDate } from "./format";
import { Loaded, ViewHead } from "./parts";
import { asRows, usePatientRecord } from "./record";
import type { PatientProps, Text } from "./record";

function summary(name: string, rows: Text[]) {
  let text = `Resumen de consultas - ${name}\n`;
  if (!rows.length) return `${text}Sin consultas o controles cargados todavía.`;
  rows.forEach((row, index) => {
    text += `\n${index + 1}. ${shortDate(row.fecha)}\nPeso: ${row.peso || "—"} kg · IMC: ${bmi(row.peso, row.talla) || "—"}\n`;
    if (row.talla) text += `Talla: ${row.talla} m\n`;
    if (row.grasa || row.musculo || row.visceral)
      text += `Composición: grasa ${row.grasa || "—"}% · músculo ${row.musculo || "—"}% · visceral ${row.visceral || "—"}\n`;
    if (row.cintura) text += `Cintura: ${row.cintura} cm\n`;
    if (row.adherencia) text += `Adherencia: ${row.adherencia}/10\n`;
    if (row.hambre) text += `Hambre: ${row.hambre}\n`;
    if (row.actividad) text += `Actividad física: ${row.actividad}\n`;
    if (row.medic) text += `Medicación/suplementos: ${row.medic}\n`;
    if (row.obs) text += `Observaciones: ${row.obs}\n`;
  });
  const weights = rows.map((row) => Number(row.peso)).filter((w) => w > 0);
  if (weights.length > 1) {
    const difference = (weights.at(-1)! - weights[0]).toFixed(1);
    text += `\nCambio de peso total: ${Number(difference) > 0 ? "+" : ""}${difference} kg`;
  }
  return text;
}

export function Carnet(props: PatientProps) {
  const record = usePatientRecord(props);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState(false);
  return (
    <Loaded query={record.query}>
      {({ patient, history }) => {
        const name = `${patient.first_name} ${patient.last_name}`;
        const rows = asRows(history?.evolucion).filter(
          (row) => row.fecha || row.peso,
        );
        return (
          <section className="view">
            <ViewHead title="Carnet de evolución" />
            <div className="carnet-patient">
              <div>
                <div className="name">{name}</div>
                <div className="sub">Datos registrados en controles</div>
              </div>
              <button
                type="button"
                className="clay no-print"
                onClick={() => {
                  setText(summary(name, rows));
                  setCopied(false);
                }}
              >
                Generar resumen WhatsApp
              </button>
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Peso (kg)</th>
                    <th>IMC</th>
                    <th>Talla (m)</th>
                    <th>% grasa</th>
                    <th>Cintura (cm)</th>
                    <th>% músculo</th>
                    <th>Grasa visceral</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={index}>
                      <td>{shortDate(row.fecha)}</td>
                      <td>{row.peso || "—"}</td>
                      <td className="computed">
                        {bmi(row.peso, row.talla) || "—"}
                      </td>
                      <td>{row.talla || "—"}</td>
                      <td>{row.grasa || "—"}</td>
                      <td>{row.cintura || "—"}</td>
                      <td>{row.musculo || "—"}</td>
                      <td>{row.visceral || "—"}</td>
                    </tr>
                  ))}
                  {!rows.length && (
                    <tr>
                      <td colSpan={8}>
                        Todavía no hay controles cargados en Evolución.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="row-actions">
              <button
                type="button"
                className="ghost"
                onClick={() => window.print()}
              >
                Imprimir carnet / PDF
              </button>
              {text && (
                <button
                  type="button"
                  className="ghost"
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(text)
                      .then(() => setCopied(true))
                  }
                >
                  {copied ? "Resumen copiado" : "Copiar resumen"}
                </button>
              )}
            </div>
            <div className="helper-note" style={{ marginTop: 16 }}>
              Este carnet se actualiza desde la sección Evolución.
            </div>
            {text && <div className="whats-summary no-print">{text}</div>}
          </section>
        );
      }}
    </Loaded>
  );
}
