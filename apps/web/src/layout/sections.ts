import {
  CalendarDays,
  CookingPot,
  House,
  LibraryBig,
  NotebookTabs,
  Settings,
  UsersRound,
  Utensils,
} from "lucide-react";

export const startSection = {
  path: "/inicio",
  title: "Inicio",
  icon: House,
} as const;

const patients = {
  path: "/pacientes",
  title: "Pacientes",
  icon: UsersRound,
  empty: "El listado de pacientes todavía no está disponible.",
} as const;

const calendar = {
  path: "/calendario",
  title: "Calendario",
  icon: CalendarDays,
  empty: "La agenda de turnos todavía no está disponible.",
} as const;

export const dailySections = [startSection, patients, calendar];

export const resourceSections = [
  {
    path: "/planes-base",
    title: "Planes base",
    icon: NotebookTabs,
    empty: "Los planes base todavía no están disponibles.",
  },
  {
    path: "/menus",
    title: "Menús",
    icon: Utensils,
    empty: "Los menús todavía no están disponibles.",
  },
  {
    path: "/recetas",
    title: "Recetas",
    icon: CookingPot,
    empty: "Las recetas todavía no están disponibles.",
  },
  {
    path: "/biblioteca",
    title: "Biblioteca",
    icon: LibraryBig,
    empty: "La biblioteca todavía no está disponible.",
  },
] as const;

export const settingsSection = {
  path: "/configuracion",
  title: "Configuración",
  icon: Settings,
  empty: "La configuración todavía no está disponible.",
} as const;

export function availableSections(role: string) {
  return role === "administrativo"
    ? [patients, calendar]
    : [patients, calendar, ...resourceSections, settingsSection];
}
