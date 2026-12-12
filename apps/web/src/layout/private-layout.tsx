import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  formatDate,
  toLocalDate,
  LogoPlaceholder,
  Select,
} from "@nutrifree/ui";
import {
  CalendarDays,
  ChevronDown,
  House,
  LogOut,
  Menu,
  Search,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import {
  availableSections,
  dailySections,
  resourceSections,
  settingsSection,
  startSection,
} from "./sections";

function BuenosAiresDate() {
  const date = toLocalDate(new Date());
  return (
    <time
      dateTime={date ?? undefined}
      className="text-small text-nf-gris-texto"
    >
      {formatDate(date)}
    </time>
  );
}

type NavigationSection =
  | (typeof dailySections)[number]
  | (typeof resourceSections)[number]
  | typeof settingsSection;

function SectionLinks({
  sections,
  onNavigate,
}: {
  sections: readonly NavigationSection[];
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-1">
      {sections.map(({ icon: Icon, path, title }) => (
        <li key={path}>
          <NavLink
            to={path}
            end={path !== "/pacientes"}
            title={title}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex min-h-touch items-center gap-3 rounded-control border-l-4 px-3 py-2 font-bold no-underline
              outline-nf-lima ${
                isActive
                  ? "border-l-nf-verde-oscuro bg-nf-lima text-nf-verde-oscuro"
                  : "border-l-transparent text-nf-crema hover:bg-nf-crema/10"
              }`
            }
          >
            <Icon size={20} aria-hidden="true" className="shrink-0" />
            <span className={onNavigate ? "" : "md:max-lg:sr-only"}>
              {title}
            </span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function Navigation({
  showResources,
  onNavigate,
}: {
  showResources: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navegación principal" className="space-y-6">
      <SectionLinks sections={dailySections} onNavigate={onNavigate} />
      {showResources && (
        <>
          <div className="space-y-2">
            <p
              className={`px-3 text-small font-bold ${onNavigate ? "" : "md:max-lg:sr-only"}`}
            >
              Recursos
            </p>
            <SectionLinks sections={resourceSections} onNavigate={onNavigate} />
          </div>
          <div className="border-t border-nf-crema/30 pt-3">
            <SectionLinks
              sections={[settingsSection]}
              onNavigate={onNavigate}
            />
          </div>
        </>
      )}
    </nav>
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
  const [openPanel, setOpenPanel] = useState<
    "navigation" | "search" | "account" | null
  >(null);
  const closePanel = () => setOpenPanel(null);
  const section = [startSection, ...availableSections(organization.role)].find(
    ({ path }) => path === location.pathname.replace(/\/$/, ""),
  );
  const title =
    location.pathname === "/pacientes/nuevo"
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
                          : (section?.title ?? "Página no disponible");
  const showResources = organization.role !== "administrativo";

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
        setOpenPanel("search");
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, [openPanel]);

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[4.5rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#contenido"
        className="sr-only z-30 rounded-control bg-nf-blanco px-4 py-3 focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:left-2"
      >
        Saltar al contenido
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto bg-nf-verde-oscuro p-2 text-nf-crema md:flex lg:p-4">
        <Link
          to="/inicio"
          className="flex min-h-touch items-center rounded-control px-3 text-nf-crema no-underline outline-nf-lima"
          aria-label="NutriFree, inicio"
        >
          <House size={20} className="shrink-0 lg:hidden" aria-hidden="true" />
          <span className="hidden lg:inline">
            <LogoPlaceholder compact />
          </span>
        </Link>
        <Navigation showResources={showResources} />
        <div className="mt-auto space-y-2 border-t border-nf-crema/30 pt-4">
          <p className="hidden px-3 text-small font-bold lg:block">
            {fullName}
          </p>
          <Button
            variant="secondary"
            className="w-full outline-nf-lima lg:justify-start"
            onClick={onSignOut}
            title="Cerrar sesión"
          >
            <LogOut size={18} aria-hidden="true" />
            <span className="md:max-lg:sr-only">Cerrar sesión</span>
          </Button>
        </div>
      </aside>

      <div className="min-w-0">
        <header
          className={`z-10 border-b border-nf-linea bg-nf-blanco ${/^\/pacientes\/[^/]+\/ficha/.test(location.pathname) ? "" : "sticky top-0"}`}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 sm:gap-3 sm:px-6 lg:px-8">
            <Button
              variant="secondary"
              className="md:hidden"
              aria-label="Abrir menú"
              aria-haspopup="dialog"
              onClick={() => setOpenPanel("navigation")}
            >
              <Menu size={20} aria-hidden="true" />
            </Button>
            <h1 className="order-last w-full text-h1 font-bold sm:order-0 sm:mr-auto sm:w-auto">
              {title}
            </h1>
            <Button
              id="patient-search"
              variant="secondary"
              className="ml-auto sm:ml-0"
              aria-haspopup="dialog"
              aria-keyshortcuts="/"
              onClick={() => setOpenPanel("search")}
            >
              <Search size={18} aria-hidden="true" />
              <span>
                Buscar<span className="sr-only sm:not-sr-only"> pacientes</span>
              </span>
              <kbd
                className="hidden rounded-control bg-nf-sistema px-1.5 text-small sm:block"
                aria-hidden="true"
              >
                /
              </kbd>
            </Button>
            <Button
              variant="secondary"
              aria-label="Cuenta"
              aria-haspopup="dialog"
              onClick={() => setOpenPanel("account")}
            >
              <UserRound size={18} aria-hidden="true" />
              <ChevronDown
                size={14}
                className="hidden sm:block"
                aria-hidden="true"
              />
            </Button>
          </div>
        </header>

        <main
          id="contenido"
          tabIndex={-1}
          className="mx-auto min-w-0 max-w-6xl px-4 py-6 sm:px-6 lg:px-8"
        >
          <Outlet />
        </main>
      </div>

      <Dialog
        title="Menú"
        fullscreen
        open={openPanel === "navigation"}
        onClose={closePanel}
      >
        <div className="space-y-6 rounded-card bg-nf-verde-oscuro p-4 text-nf-crema">
          <LogoPlaceholder compact />
          <Navigation showResources={showResources} onNavigate={closePanel} />
          <div className="space-y-2 border-t border-nf-crema/30 pt-4">
            <p className="font-bold">{fullName}</p>
            <Button
              variant="secondary"
              className="outline-nf-lima"
              onClick={onSignOut}
            >
              <LogOut size={18} aria-hidden="true" /> Cerrar sesión
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        title="Buscar pacientes"
        open={openPanel === "search"}
        onClose={closePanel}
      >
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const term = String(
              new FormData(event.currentTarget).get("term") ?? "",
            ).trim();
            if (term.length < 2) return;
            onPatientSearch(term);
            closePanel();
          }}
        >
          <Input
            label="Nombre, apellido o DNI"
            name="term"
            type="search"
            required
            minLength={2}
            maxLength={160}
            autoComplete="off"
          />
          <Button type="submit">Buscar</Button>
        </form>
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

export function Home({
  organization,
  roleLabel,
}: {
  organization: string;
  roleLabel: string;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold">{organization}</p>
          <p className="text-small text-nf-gris-texto">{roleLabel}</p>
        </div>
        <BuenosAiresDate />
      </div>
      <Card>
        <EmptyState
          title="Actividad del consultorio"
          icon={<CalendarDays size={24} />}
        >
          Acá vas a ver el resumen de turnos y de la actividad del consultorio.
        </EmptyState>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2">
        <QuickLink path="/pacientes" icon={<UsersRound size={20} />}>
          Pacientes
        </QuickLink>
        <QuickLink path="/calendario" icon={<CalendarDays size={20} />}>
          Calendario
        </QuickLink>
      </div>
    </div>
  );
}

function QuickLink({
  path,
  icon,
  children,
}: {
  path: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link
      to={path}
      className="flex min-h-touch items-center gap-3 rounded-card border border-nf-linea bg-nf-blanco p-4 font-bold text-nf-verde-oscuro"
    >
      <span aria-hidden="true">{icon}</span>
      {children}
    </Link>
  );
}
