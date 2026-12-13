import { z } from "zod";

export const patientStatuses = {
  activo: "Activo",
  seguimiento: "Seguimiento",
  alta: "Alta",
  inactivo: "Inactivo",
} as const;

const isoDate = z.iso.date();
const optionalText = z
  .string()
  .trim()
  .transform((value) => value || null);

export function birthDateToIso(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match || match[3] === "0000") return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return isoDate.safeParse(iso).success ? iso : null;
}

export function patientSchema(today: string) {
  return z.object({
    first_name: z
      .string()
      .trim()
      .min(1, "Falta el nombre.")
      .max(80, "Ingresá hasta 80 caracteres."),
    last_name: z
      .string()
      .trim()
      .min(1, "Falta el apellido.")
      .max(80, "Ingresá hasta 80 caracteres."),
    birth_date: z.string().transform((value, context) => {
      const iso = birthDateToIso(value);
      if (!iso || iso > today) {
        context.addIssue({
          code: "custom",
          message: iso
            ? "La fecha de nacimiento no puede ser futura."
            : "Ingresá una fecha válida en formato DD/MM/AAAA.",
        });
        return z.NEVER;
      }
      return iso;
    }),
    national_id: optionalText.refine(
      (value) => value === null || /^\d{7,8}$/.test(value),
      "El DNI debe tener 7 u 8 dígitos.",
    ),
    phone: optionalText,
    email: optionalText.refine(
      (value) => value === null || z.email().safeParse(value).success,
      "Ingresá un correo válido.",
    ),
    city: optionalText,
    address: optionalText,
    occupation: optionalText,
    health_insurance: optionalText,
    emergency_contact: optionalText,
    responsible_professional_id: z.uuid({
      error: "Elegí al profesional responsable.",
    }),
    status: z.enum(["activo", "seguimiento", "alta", "inactivo"]),
  });
}

export type PatientFormValues = z.input<ReturnType<typeof patientSchema>>;
export type PatientDraft = z.output<ReturnType<typeof patientSchema>>;
export * from "./legacy-export";
