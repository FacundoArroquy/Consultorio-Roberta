export type MethodStatus = "pendiente" | "validacion" | "aprobado" | "obsoleto";

export const methodStatusLabels: Record<MethodStatus, string> = {
  pendiente: "Pendiente",
  validacion: "En validación",
  aprobado: "Aprobado",
  obsoleto: "Obsoleto",
};

/** Solo un método aprobado se puede ejecutar; la base lo vuelve a verificar. */
export function isExecutableMethod(status: string): status is "aprobado" {
  return status === "aprobado";
}

export type MethodAction = "validacion" | "pendiente" | "aprobar" | "obsoleto";

/** Acciones de la administradora según el estado. Un método obsoleto no tiene salida. */
export function methodActions(status: string): MethodAction[] {
  switch (status) {
    case "pendiente":
      return ["validacion", "aprobar", "obsoleto"];
    case "validacion":
      return ["pendiente", "aprobar", "obsoleto"];
    case "aprobado":
      return ["obsoleto"];
    default:
      return [];
  }
}
