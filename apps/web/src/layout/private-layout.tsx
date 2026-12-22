import { Button, Dialog, Select } from "@nutrifree/ui";
import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { useSelectedPatient } from "../views/selected-patient";
import { availableSections, startSection } from "./sections";

/** Menú lateral del prototipo. Los módulos del paciente usan el elegido. */
const modules = [
  ["⌂", "/inicio", "Inicio"],
  ["☷", "/calendario", "Calendario mensual"],
  ["◉", "/pacientes", "Pacientes"],
  ["①", "ficha", "Ficha paciente"],
  ["②", "evolucion", "Evolución"],
  ["③", "carnet", "Carnet"],
  ["④", "intercambios", "Intercambios + plan"],
  ["⑥", "estudios", "Estudios"],
  ["⑦", "antropometria", "Antropometría"],
  ["⑤", "/planes-base", "Planes base"],
  ["⑧", "/menus", "Menús"],
  ["⑨", "/recetas", "Recetas"],
  ["♧", "/biblioteca", "Biblioteca"],
  ["⚙", "/configuracion", "Configuración"],
] as const;

function Navigation({
  organizationId,
  administrative,
  onNavigate,
}: {
  organizationId: string;
  administrative: boolean;
  onNavigate?: () => void;
}) {
  const { pathname } = useLocation();
  const selected = useSelectedPatient(organizationId);
  const patientId =
    /^\/pacientes\/([0-9a-f-]{36})\//i.exec(pathname)?.[1] ?? selected;
  return (
    <nav aria-label="Navegación principal" className="navlist">
      {modules
        .filter(
          ([, target]) =>
            !administrative ||
            ["/inicio", "/calendario", "/pacientes"].includes(target),
        )
        .map(([icon, target, title]) => {
          const to = target.startsWith("/")
            ? target
            : patientId
              ? `/pacientes/${patientId}/${target}`
              : "/inicio";
          const active = target.startsWith("/")
            ? pathname === target
            : pathname.endsWith(`/${target}`);
          return (
            <Link
              key={title}
              to={to}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={active ? "nav-item active" : "nav-item"}
            >
              <span className="ic" aria-hidden="true">
                {icon}
              </span>
              <span className="label">{title}</span>
            </Link>
          );
        })}
    </nav>
  );
}

function Brand() {
  return (
    <div className="brand">
      <div className="brand-name">✦ Roberta Dagnino</div>
      <div className="brand-role">Lic. en Nutrición</div>
    </div>
  );
}

type Organization = { id: string; name: string; role: string };

export function PrivateLayout({
  fullName,
  roleLabel,
  organization,
  memberships,
  onSelectOrganization,
  onSignOut,
  onPatientSearch,
}: {
  fullName: string;
  roleLabel: string;
  organization: Organization;
  memberships: Organization[];
  onSelectOrganization: (id: string) => void;
  onSignOut: () => void;
  onPatientSearch: (term: string) => void;
}) {
  const location = useLocation();
  const [openPanel, setOpenPanel] = useState<"navigation" | "account" | null>(
    null,
  );
  const closePanel = () => setOpenPanel(null);
  const section = [startSection, ...availableSections(organization.role)].find(
    ({ path }) => path === location.pathname.replace(/\/$/, ""),
  );
  const moduleTitle = modules.find(
    ([, target]) =>
      !target.startsWith("/") && location.pathname.endsWith(`/${target}`),
  )?.[2];
  const title =
    moduleTitle ??
    (location.pathname === "/pacientes/nuevo"
      ? "Nuevo paciente"
      : /^\/pacientes\/[^/]+\/editar\/?$/.test(location.pathname)
        ? "Editar datos administrativos"
        : location.pathname.endsWith("/evolucion")
          ? "Evolución"
          : location.pathname.endsWith("/carnet")
            ? "Carnet"
            : /\/consultas(?:\/[^/]+)?\/?$/.test(location.pathname)
              ? "Consultas"
              : location.pathname.endsWith("/ficha/criterio")
                ? "Criterio profesional"
                : location.pathname.endsWith("/ficha/anamnesis")
                  ? "Anamnesis alimentaria, actividad y hábitos"
                  : location.pathname.endsWith("/ficha/tratamientos")
                    ? "Medicación y suplementos"
                    : /^\/pacientes\/[^/]+\/ficha\/?$/.test(location.pathname)
                      ? "Ficha administrativa"
                      : location.pathname === "/salir"
                        ? "Cerrar sesión"
                        : section?.path === startSection.path
                          ? "Consultorio NutriFree"
                          : (section?.title ?? "Página no disponible"));
  const administrative = organization.role === "administrativo";
  const initials = fullName
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  useEffect(() => {
    document.title =
      title === "Consultorio NutriFree"
        ? title
        : `${title} · Consultorio NutriFree`;
  }, [title]);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      const editing =
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          Boolean(
            event.target.closest("input, textarea, select, [role=textbox]"),
          ));
      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !editing &&
        !openPanel
      ) {
        event.preventDefault();
        document.getElementById("patient-search")?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [openPanel]);

  return (
    <div className="app-shell">
      <a
        href="#contenido"
        className="sr-only z-30 rounded-control bg-nf-blanco px-4 py-3 focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:left-2"
      >
        Saltar al contenido
      </a>

      <aside className="sidebar">
        <Brand />
        <Navigation
          organizationId={organization.id}
          administrative={administrative}
        />
        <div className="sidebar-foot">
          NutriFree · Nutrición real, vida real
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div>
            <button
              type="button"
              className="menu-toggle"
              aria-label="Abrir menú"
              onClick={() => setOpenPanel("navigation")}
            >
              ☰
            </button>
            <span className="crumb">{title}</span>
          </div>
          <div className="topbar-tools">
            <span className="system-status">● Sistema activo</span>
            <form
              className="search-box"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                const term = String(
                  new FormData(event.currentTarget).get("term") ?? "",
                ).trim();
                if (term.length >= 2) onPatientSearch(term);
              }}
            >
              ⌕
              <input
                id="patient-search"
                name="term"
                type="search"
                aria-label="Buscar paciente"
                placeholder="Buscar paciente..."
                maxLength={160}
                autoComplete="off"
              />
            </form>
            <button
              type="button"
              className="profile-chip"
              aria-label="Cuenta"
              onClick={() => setOpenPanel("account")}
            >
              {initials}
            </button>
          </div>
        </header>

        <main id="contenido" tabIndex={-1} className="app-outlet">
          <Outlet />
        </main>
      </div>

      <Dialog
        title="Menú"
        fullscreen
        open={openPanel === "navigation"}
        onClose={closePanel}
      >
        <div className="rounded-card bg-nf-verde-oscuro py-4 text-nf-crema">
          <Brand />
          <Navigation
            organizationId={organization.id}
            administrative={administrative}
            onNavigate={closePanel}
          />
        </div>
      </Dialog>

      <Dialog
        title="Cuenta"
        open={openPanel === "account"}
        onClose={closePanel}
      >
        <div className="space-y-4">
          <p className="font-bold">{fullName}</p>
          <p>{roleLabel}</p>
          {memberships.length > 1 ? (
            <Select
              label="Organización"
              value={organization.id}
              onChange={(event) => {
                onSelectOrganization(event.target.value);
                closePanel();
              }}
            >
              {memberships.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          ) : (
            <p>{organization.name}</p>
          )}
          <Button variant="secondary" onClick={onSignOut}>
            Cerrar sesión
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
