export const statusLabels: Record<string, string> = {
  borrador: "Borrador",
  pendiente_revision: "Pendiente de revisión",
  aprobado: "Aprobado",
  entregado: "Entregado",
  reemplazado: "Reemplazado",
  archivado: "Archivado",
};

export type PlanAction =
  | "editar"
  | "enviar_revision"
  | "volver_borrador"
  | "aprobar"
  | "entregar"
  | "archivar"
  | "duplicar";

/** Acciones disponibles según el estado; las versiones entregadas son inmutables. */
export function actionsFor(status: string): PlanAction[] {
  switch (status) {
    case "borrador":
      return ["editar", "enviar_revision", "archivar", "duplicar"];
    case "pendiente_revision":
      return ["editar", "volver_borrador", "aprobar", "archivar", "duplicar"];
    case "aprobado":
      return ["editar", "entregar", "archivar", "duplicar"];
    default:
      return ["duplicar"];
  }
}

export const isLocked = (status: string) =>
  status === "entregado" || status === "reemplazado" || status === "archivado";

export const DELIVERY_WARNING =
  "Una vez entregado, este PDF no se puede modificar. Si hay que cambiar algo, vas a crear una nueva versión.";
