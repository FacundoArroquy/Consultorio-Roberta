import { z } from "zod";

/**
 * Sobre del JSON que genera `legacy/exportar.html` (T9.1). Solo se valida la forma del sobre:
 * el contenido de cada registro viene del prototipo y se revisa fila por fila al armar el plan.
 */
export const legacyExportSchema = z.object({
  format: z.literal("consultorio-export"),
  version: z.literal(1),
  exported_at: z.iso.datetime(),
  localStorage: z.record(z.string(), z.unknown()),
  indexedDb: z
    .object({ consultorioEstudios: z.array(z.record(z.string(), z.unknown())) })
    .optional(),
  supabase: z
    .object({
      tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
      errors: z.record(z.string(), z.string()).optional(),
    })
    .nullable()
    .optional(),
});

export type LegacyExport = z.infer<typeof legacyExportSchema>;

/** Lee el texto del archivo y devuelve el sobre validado o un mensaje en español. */
export function parseLegacyExport(
  text: string,
): { ok: true; data: LegacyExport } | { ok: false; message: string } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, message: "El archivo no es un JSON válido." };
  }
  const parsed = legacyExportSchema.safeParse(json);
  if (!parsed.success)
    return {
      ok: false,
      message:
        "El archivo no es una exportación del prototipo (formato «consultorio-export», versión 1). Generalo de nuevo con la página de exportación.",
    };
  return { ok: true, data: parsed.data };
}
