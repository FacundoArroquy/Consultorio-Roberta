import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import type { AuthClient } from "../auth/client";
import { rememberPatient, useSelectedPatient } from "./selected-patient";

const cards = [
  ["①", "ficha", "Ficha paciente", "Historia clínica y datos del paciente."],
  [
    "②",
    "evolucion",
    "Evolución",
    "Controles y seguimiento a lo largo del tiempo.",
  ],
  ["③", "carnet", "Carnet", "Resumen para enviar por WhatsApp."],
  [
    "④",
    "intercambios",
    "Intercambios + plan",
    "Plan personalizado a partir de intercambios.",
  ],
  [
    "⑤",
    "/planes-base",
    "Planes base",
    "Planes predeterminados: 1200 / 1400 / 1600…",
  ],
  ["⑥", "estudios", "Estudios", "Laboratorio, imágenes y observaciones."],
  [
    "⑦",
    "antropometria",
    "Antropometría",
    "Composición corporal y mediciones avanzadas.",
  ],
  [
    "⑧",
    "/biblioteca",
    "Biblioteca",
    "Material clínico y recursos reutilizables.",
  ],
  ["⑨", "/menus", "Menús + recetas", "Archivo de menús y recetas."],
];

export function Inicio({
  client,
  organizationId,
  administrative,
}: {
  client: AuthClient;
  organizationId: string;
  administrative: boolean;
}) {
  const selected = useSelectedPatient(organizationId);
  const query = useQuery({
    queryKey: ["patient-selector", organizationId],
    queryFn: async ({ signal }) => {
      const { data, error } = await client
        .from("v_patient_list")
        .select("id, first_name, last_name")
        .eq("organization_id", organizationId)
        .neq("status", "archivado")
        .order("last_name")
        .abortSignal(signal);
      if (error) throw error;
      return data;
    },
  });
  const current = query.data?.find((entry) => entry.id === selected);

  return (
    <section className="view">
      <div className="hero">
        <div className="eyebrow">Consultorio 2.0</div>
        <h1>Tu espacio de trabajo clínico, simple y ordenado.</h1>
        <p>
          Un lugar único para la ficha del paciente, su evolución y todo el
          material que usás en cada consulta.
        </p>
      </div>
      <div className="patient-filter">
        <label htmlFor="patient-filter">Filtrar por paciente</label>
        <div className="filter-row">
          <select
            id="patient-filter"
            value={current?.id ?? ""}
            onChange={(event) =>
              rememberPatient(organizationId, event.target.value)
            }
          >
            <option value="">Sin paciente seleccionado</option>
            {query.data?.map((entry) => (
              <option key={entry.id!} value={entry.id!}>
                {entry.first_name} {entry.last_name}
              </option>
            ))}
          </select>
          <Link to="/pacientes/nuevo">Nuevo paciente</Link>
        </div>
        <div className="selected-note">
          {query.isError
            ? "No pudimos cargar los pacientes."
            : current
              ? `Paciente seleccionado: ${current.first_name} ${current.last_name}`
              : "Elegí un paciente para trabajar los módulos con sus datos."}
        </div>
      </div>
      {!administrative && (
        <div className="module-grid">
          {cards.map(([number, target, title, detail]) => (
            <Link
              key={title}
              className="module-card"
              to={
                target.startsWith("/")
                  ? target
                  : current
                    ? `/pacientes/${current.id}/${target}`
                    : "/pacientes"
              }
            >
              <div className="num">{number}</div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </Link>
          ))}
        </div>
      )}
      <div className="quote-strip">
        "Acompañar, educar y empoderar para transformar hábitos en salud." ♥
      </div>
    </section>
  );
}
