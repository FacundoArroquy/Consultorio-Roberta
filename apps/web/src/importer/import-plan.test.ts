import { describe, expect, it } from "vitest";
import type { LegacyExport } from "@nutrifree/validation";
import {
  buildImportPlan,
  deterministicUuid,
  isoDateOrNull,
  parseNumber,
} from "./import-plan";

const ORG = "00000000-0000-4000-8000-000000000001";
const NOW = new Date("2026-12-13T15:00:00Z");

function exportOf(
  local: Record<string, unknown>,
  cloud?: Record<string, unknown[]>,
): LegacyExport {
  return {
    format: "consultorio-export",
    version: 1,
    exported_at: NOW.toISOString(),
    localStorage: local,
    indexedDb: { consultorioEstudios: [{ id: "f1" }] },
    supabase: cloud ? { tables: cloud as never } : null,
  };
}

const patient = (extra: Record<string, unknown> = {}) => ({
  id: "p1",
  nombre: "Paciente Sintética",
  fichaBase: {
    f_nombre: "Paciente",
    f_apellido: "Sintética",
    f_fnac: "1990-05-20",
    f_telefono: "1100000000",
    f_sexo: "Femenino",
  },
  consultas: [
    {
      id: "c2",
      f_fecha_consulta: "2026-11-10",
      f_peso_hab: "78,5",
      f_talla_hab: "1,65",
      f_cintura: "90",
      f_adherencia: "8",
      f_motivo: "Control",
      f_hambre: "Moderada",
      f_medicacion: "Metformina",
    },
    {
      id: "c1",
      f_fecha_consulta: "2026-10-01",
      f_peso_hab: "80",
      f_talla_hab: "165",
      f_grasa: "30",
    },
  ],
  ...extra,
});

describe("plan de importación", () => {
  it("convierte números del prototipo sin inventar ceros", () => {
    expect(parseNumber("78,5")).toBe(78.5);
    expect(parseNumber("")).toBeNull();
    expect(Number.isNaN(parseNumber("abc"))).toBe(true);
    expect(isoDateOrNull("2026-02-30")).toBeNull();
    expect(isoDateOrNull("15/03/2026")).toBe("2026-03-15");
  });

  it("genera ids deterministas para poder reintentar", async () => {
    expect(await deterministicUuid(ORG, "paciente", "p1")).toBe(
      await deterministicUuid(ORG, "paciente", "p1"),
    );
    expect(await deterministicUuid(ORG, "paciente", "p1")).not.toBe(
      await deterministicUuid(ORG, "paciente", "p2"),
    );
    expect(await deterministicUuid(ORG, "paciente", "p1")).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("mapea paciente y consultas: talla m → cm, primera/control, textos con prefijo", async () => {
    const plan = await buildImportPlan(
      exportOf({ consultorioPacientes: [patient()] }),
      ORG,
      NOW,
    );
    const [entry] = plan.patients;
    expect(entry?.blocked).toBe(false);
    expect(
      entry?.consultations.map((c) => c.content.consultation_type),
    ).toEqual(["primera", "control"]);
    const latest = entry?.consultations[1];
    expect(latest?.measurements).toEqual({
      weight_kg: 78.5,
      height_cm: 165,
      waist_cm: 90,
    });
    expect(latest?.content.adherence).toBe("8/10");
    expect(latest?.content.symptoms).toBe("Hambre/saciedad: Moderada");
    expect(latest?.content.changes).toBe(
      "Medicación y suplementos: Metformina",
    );
    expect(latest?.content.consultation_at).toBe("2026-11-10T15:00:00.000Z");
    // La talla 165 (ya en cm) no se adivina.
    expect(entry?.consultations[0]?.measurements).toEqual({
      weight_kg: 80,
      height_cm: null,
      waist_cm: null,
    });
    expect(
      entry?.issues.some((issue) =>
        issue.message.includes("no parece estar en metros"),
      ),
    ).toBe(true);
    expect(plan.notMigrated).toMatchObject({
      studyFiles: 1,
      sexValues: 1,
      bioimpedanceRows: 1,
    });
  });

  it("bloquea al paciente sin apellido o sin fecha de nacimiento", async () => {
    const plan = await buildImportPlan(
      exportOf({
        consultorioPacientes: [
          patient({
            fichaBase: { f_nombre: "Solo", f_apellido: "", f_fnac: "" },
            nombre: "Solo",
          }),
        ],
      }),
      ORG,
      NOW,
    );
    expect(plan.patients[0]?.blocked).toBe(true);
    expect(
      plan.patients[0]?.issues.filter((issue) => issue.level === "error"),
    ).toHaveLength(2);
  });

  it("separa nombre y apellido que venían juntos y lo avisa", async () => {
    const plan = await buildImportPlan(
      exportOf({
        consultorioPacientes: [
          {
            id: "v1",
            nombre: "Ana María Pérez",
            ficha: { f_nombre: "Ana María Pérez", f_fnac: "1980-01-01" },
          },
        ],
      }),
      ORG,
      NOW,
    );
    expect(plan.patients[0]).toMatchObject({
      first_name: "Ana",
      last_name: "María Pérez",
    });
    expect(plan.patients[0]?.issues[0]?.level).toBe("warning");
  });

  it("excluye el paciente demo y descarta filas de evolución vacías", async () => {
    const plan = await buildImportPlan(
      exportOf({
        consultorioPacientes: [
          { id: "demo-1", nombre: "Demo" },
          patient({
            evolRows: [
              { id: "e0" },
              { id: "e1", fecha: "2026-11-10", peso: "70" },
              { id: "e2", fecha: "2026-12-01", peso: "77", obs: "Bien" },
              { id: "e3", peso: "70" },
            ],
          }),
        ],
      }),
      ORG,
      NOW,
    );
    expect(plan.excludedDemo).toBe(1);
    expect(plan.discardedEmptyRows).toBe(1);
    const entry = plan.patients[0];
    expect(entry?.consultations).toHaveLength(3); // 2 consultas + la fila del 2026-12-01
    expect(
      entry?.issues.some((issue) =>
        issue.message.includes("ya hay una consulta del 2026-11-10"),
      ),
    ).toBe(true);
    expect(
      entry?.issues.some((issue) =>
        issue.message.includes("no una fecha válida"),
      ),
    ).toBe(true);
  });

  it("une navegador y nube sin duplicar consultas por id", async () => {
    const plan = await buildImportPlan(
      exportOf(
        { consultorioPacientes: [patient()] },
        {
          patients: [
            { id: "p1", name: "x" },
            {
              id: "p9",
              ficha_base: {
                f_nombre: "Solo",
                f_apellido: "Nube",
                f_fnac: "1985-02-02",
              },
            },
          ],
          consultations: [
            {
              id: "c1",
              patient_id: "p1",
              consultation_date: "2026-10-01",
              data: {},
            },
            {
              id: "c3",
              patient_id: "p1",
              consultation_date: "2026-12-05",
              data: { f_motivo: "Solo en la nube" },
            },
          ],
        },
      ),
      ORG,
      NOW,
    );
    expect(plan.patients).toHaveLength(2);
    expect(
      plan.patients.find((entry) => entry.legacyId === "p1")?.consultations,
    ).toHaveLength(3);
  });

  it("mapea turnos: hora de Argentina, estado por fecha, y omite los sin paciente", async () => {
    const plan = await buildImportPlan(
      exportOf({
        consultorioPacientes: [patient()],
        consultorioEventos: [
          {
            id: "t1",
            patientId: "p1",
            title: "Control",
            start: "2026-12-01T10:00",
            duration: "45",
          },
          {
            id: "t2",
            patientId: "p1",
            title: "Futuro",
            start: "2026-12-20T09:00",
            end: "2026-12-20T09:30",
          },
          {
            id: "t3",
            patientId: "nadie",
            title: "Huérfano",
            start: "2026-12-20T09:00",
          },
        ],
      }),
      ORG,
      NOW,
    );
    const turnos = plan.patients[0]?.appointments ?? [];
    expect(turnos.map((turno) => turno.status)).toEqual([
      "realizado",
      "programado",
    ]);
    expect(turnos[0]).toMatchObject({
      starts_at: "2026-12-01T13:00:00.000Z",
      ends_at: "2026-12-01T13:45:00.000Z",
    });
    expect(plan.skippedAppointments).toBe(1);
  });

  it("reinterpreta la hora de los turnos que vienen de la nube", async () => {
    const plan = await buildImportPlan(
      exportOf(
        { consultorioPacientes: [patient()] },
        {
          events: [
            {
              id: "n1",
              patient_id: "p1",
              title: "Nube",
              start_at: "2026-12-20T10:00:00+00:00",
              end_at: "2026-12-20T10:45:00+00:00",
            },
          ],
        },
      ),
      ORG,
      NOW,
    );
    expect(plan.patients[0]?.appointments[0]?.starts_at).toBe(
      "2026-12-20T13:00:00.000Z",
    );
    expect(
      plan.issues.some((issue) => issue.message.includes("vienen de la nube")),
    ).toBe(true);
  });
});
