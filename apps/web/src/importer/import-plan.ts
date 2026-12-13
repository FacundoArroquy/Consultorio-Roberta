import { birthDateToIso } from "@nutrifree/validation";
import type { LegacyExport } from "@nutrifree/validation";

// Convierte la exportación del prototipo en un plan de importación (sin escribir nada).
// Reglas de docs/inventario-prototipo.md §5 y §8: se copia literal, no se infiere ni se inventa.

export type Issue = { level: "error" | "warning"; message: string };

export type PlannedConsultation = {
  legacyId: string;
  id: string;
  origin: "consulta" | "evolucion";
  content: {
    consultation_at: string;
    consultation_type: "primera" | "control";
    reason: string | null;
    symptoms: string | null;
    adherence: string | null;
    changes: string | null;
    indications: string | null;
    observations: string | null;
  };
  measurements: {
    weight_kg: number | null;
    height_cm: number | null;
    waist_cm: number | null;
  } | null;
};

export type PlannedAppointment = {
  legacyId: string;
  id: string;
  starts_at: string;
  ends_at: string;
  status: "programado" | "realizado";
  notes: string | null;
};

export type PlannedPatient = {
  legacyId: string;
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  phone: string | null;
  issues: Issue[];
  /** Falta un dato obligatorio: no se importa hasta completarlo en el prototipo. */
  blocked: boolean;
  consultations: PlannedConsultation[];
  appointments: PlannedAppointment[];
};

export type ImportPlan = {
  patients: PlannedPatient[];
  excludedDemo: number;
  discardedEmptyRows: number;
  skippedConsultations: number;
  skippedAppointments: number;
  /** Lo que el prototipo tiene y esta importación todavía no migra. */
  notMigrated: {
    plans: number;
    studyFiles: number;
    sexValues: number;
    bioimpedanceRows: number;
  };
  issues: Issue[];
};

type Rec = Record<string, unknown>;
const rec = (value: unknown): Rec =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Rec)
    : {};
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown) =>
  typeof value === "string"
    ? value.trim()
    : typeof value === "number"
      ? String(value)
      : "";
const orNull = (value: string) => value || null;

export async function deterministicUuid(...parts: string[]) {
  const digest = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(parts.join("|")),
    ),
  );
  digest[6] = (digest[6]! & 0x0f) | 0x50;
  digest[8] = (digest[8]! & 0x3f) | 0x80;
  const hex = Array.from(digest.slice(0, 16), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Texto del input del prototipo: coma o punto, vacío = null, no numérico = NaN. */
export function parseNumber(raw: unknown): number | null {
  const value = text(raw).replace(",", ".");
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function isoDateOrNull(raw: unknown) {
  const value = text(raw);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return birthDateToIso(value);
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : null;
}

const joinLines = (...parts: (string | null | undefined)[]) => {
  const kept = parts.filter((part): part is string => Boolean(part?.trim()));
  return kept.length ? kept.join("\n") : null;
};

type Raw = { id: string; data: Rec };
type LegacyPatient = {
  legacyId: string;
  firstName: string;
  lastName: string;
  birth: string;
  phone: string;
  sex: string;
  hasPlan: boolean;
  consultas: Raw[];
  evolRows: Raw[];
  notes: Issue[];
};

function readPatientCard(source: Rec) {
  const base = {
    ...rec(source.ficha),
    ...rec(source.fichaBase ?? source.ficha_base),
  };
  let first = text(base.f_nombre) || text(source.nombre ?? source.name);
  let last = text(base.f_apellido);
  const notes: Issue[] = [];
  if (!last && first.includes(" ")) {
    const cut = first.indexOf(" ");
    last = first.slice(cut + 1).trim();
    first = first.slice(0, cut).trim();
    notes.push({
      level: "warning",
      message:
        "El nombre y el apellido venían juntos: se separaron en el primer espacio. Revisalos.",
    });
  }
  return {
    first,
    last,
    birth: text(base.f_fnac),
    phone: text(base.f_telefono),
    sex: text(base.f_sexo),
    notes,
  };
}

function collectPatients(data: LegacyExport) {
  const patients = new Map<string, LegacyPatient>();
  const add = (source: Rec, fromCloud: boolean) => {
    const legacyId = text(source.id);
    if (!legacyId) return;
    const card = readPatientCard(source);
    const existing = patients.get(legacyId);
    const consultas = list(source.consultas).map((entry) => ({
      id: text(rec(entry).id),
      data: rec(entry),
    }));
    const evolRows = list(source.evolRows).map((entry) => ({
      id: text(rec(entry).id),
      data: rec(entry),
    }));
    if (!existing) {
      if (!consultas.length) {
        const ficha = rec(source.ficha);
        const date = text(ficha.f_fecha_consulta) || text(ficha.f_fecha_eval);
        if (date)
          consultas.push({
            id: `ficha-${legacyId}`,
            data: {
              ...ficha,
              f_fecha_consulta: date,
              f_peso_hab: text(ficha.f_peso_act) || ficha.f_peso_hab,
              f_talla_hab: text(ficha.f_talla_act) || ficha.f_talla_hab,
            },
          });
      }
      patients.set(legacyId, {
        legacyId,
        firstName: card.first,
        lastName: card.last,
        birth: card.birth,
        phone: card.phone,
        sex: card.sex,
        hasPlan: Object.values(rec(source.plan)).some((value) => text(value)),
        consultas,
        evolRows,
        notes: card.notes,
      });
      return;
    }
    // El navegador gana: se completa solo lo que falta (por id) con lo que haya en la nube.
    if (fromCloud) {
      for (const entry of consultas)
        if (!existing.consultas.some((known) => known.id === entry.id))
          existing.consultas.push(entry);
      for (const entry of evolRows)
        if (!existing.evolRows.some((known) => known.id === entry.id))
          existing.evolRows.push(entry);
    }
  };
  for (const entry of list(data.localStorage.consultorioPacientes))
    add(rec(entry), false);
  const tables = data.supabase?.tables ?? {};
  for (const row of list(tables.patients)) add(rec(row), true);
  for (const row of list(tables.consultations)) {
    const item = rec(row);
    const owner = patients.get(text(item.patient_id));
    const id = text(item.id);
    if (owner && !owner.consultas.some((known) => known.id === id))
      owner.consultas.push({
        id,
        data: {
          ...rec(item.data),
          f_fecha_consulta:
            text(rec(item.data).f_fecha_consulta) ||
            text(item.consultation_date),
        },
      });
  }
  for (const row of list(tables.evolution_rows)) {
    const item = rec(row);
    const owner = patients.get(text(item.patient_id));
    const id = text(item.id);
    if (owner && !owner.evolRows.some((known) => known.id === id))
      owner.evolRows.push({ id, data: rec(item.data) });
  }
  return patients;
}

function measurementsOf(
  source: Rec,
  weightKey: string,
  issues: Issue[],
  label: string,
) {
  const weight = parseNumber(source[weightKey]);
  const height = parseNumber(source.f_talla_hab ?? source.talla);
  const waist = parseNumber(source.f_cintura ?? source.cintura);
  const out = {
    weight_kg: null as number | null,
    height_cm: null as number | null,
    waist_cm: null as number | null,
  };
  if (weight !== null) {
    if (Number.isFinite(weight) && weight > 0 && weight <= 500)
      out.weight_kg = weight;
    else
      issues.push({
        level: "warning",
        message: `${label}: el peso «${text(source[weightKey])}» no es válido y no se importó.`,
      });
  }
  if (height !== null) {
    // El prototipo guarda metros; un valor fuera de rango plausible no se adivina.
    if (Number.isFinite(height) && height > 0.5 && height <= 2.5)
      out.height_cm = Math.round(height * 1000) / 10;
    else
      issues.push({
        level: "warning",
        message: `${label}: la talla «${text(source.f_talla_hab ?? source.talla)}» no parece estar en metros y no se importó. Revisala.`,
      });
  }
  if (waist !== null) {
    if (Number.isFinite(waist) && waist > 0 && waist <= 300)
      out.waist_cm = waist;
    else
      issues.push({
        level: "warning",
        message: `${label}: la cintura «${text(source.f_cintura ?? source.cintura)}» no es válida y no se importó.`,
      });
  }
  return out.weight_kg === null &&
    out.height_cm === null &&
    out.waist_cm === null
    ? null
    : out;
}

function adherenceOf(raw: unknown, issues: Issue[], label: string) {
  const value = parseNumber(raw);
  if (value === null) return null;
  if (Number.isInteger(value) && value >= 1 && value <= 10)
    return `${value}/10`;
  issues.push({
    level: "warning",
    message: `${label}: la adherencia «${text(raw)}» no está entre 1 y 10 y no se importó.`,
  });
  return null;
}

const atNoon = (date: string) =>
  new Date(`${date}T12:00:00-03:00`).toISOString();

export async function buildImportPlan(
  data: LegacyExport,
  organizationId: string,
  now = new Date(),
): Promise<ImportPlan> {
  const legacy = collectPatients(data);
  const plan: ImportPlan = {
    patients: [],
    excludedDemo: 0,
    discardedEmptyRows: 0,
    skippedConsultations: 0,
    skippedAppointments: 0,
    notMigrated: {
      plans: 0,
      studyFiles: data.indexedDb?.consultorioEstudios.length ?? 0,
      sexValues: 0,
      bioimpedanceRows: 0,
    },
    issues: [],
  };
  const byLegacy = new Map<string, PlannedPatient>();

  for (const item of legacy.values()) {
    if (item.legacyId.startsWith("demo")) {
      plan.excludedDemo += 1;
      continue;
    }
    const issues: Issue[] = [...item.notes];
    const birth = isoDateOrNull(item.birth);
    if (!item.lastName)
      issues.push({
        level: "error",
        message:
          "Falta el apellido. Completalo en el prototipo y volvé a exportar.",
      });
    if (!item.firstName)
      issues.push({ level: "error", message: "Falta el nombre." });
    if (!birth)
      issues.push({
        level: "error",
        message: "Falta la fecha de nacimiento o no es válida.",
      });
    else if (birth > now.toISOString().slice(0, 10))
      issues.push({
        level: "error",
        message: "La fecha de nacimiento es futura.",
      });
    if (item.sex) plan.notMigrated.sexValues += 1;
    if (item.hasPlan) plan.notMigrated.plans += 1;

    const consultations: PlannedConsultation[] = [];
    const dates = new Set<string>();
    for (const [index, raw] of item.consultas.entries()) {
      const label = `Consulta ${index + 1}`;
      const date = isoDateOrNull(raw.data.f_fecha_consulta);
      if (!date) {
        issues.push({
          level: "warning",
          message: `${label}: no tiene una fecha válida y no se importó.`,
        });
        plan.skippedConsultations += 1;
        continue;
      }
      if (
        parseNumber(raw.data.f_grasa) !== null ||
        parseNumber(raw.data.f_musculo) !== null ||
        parseNumber(raw.data.f_visceral) !== null
      )
        plan.notMigrated.bioimpedanceRows += 1;
      const basal = text(raw.data.f_basal);
      dates.add(date);
      consultations.push({
        legacyId: raw.id || `idx-${index}`,
        id: await deterministicUuid(
          organizationId,
          "consulta",
          item.legacyId,
          raw.id || `idx-${index}`,
        ),
        origin: "consulta",
        content: {
          consultation_at: atNoon(date),
          consultation_type: "control",
          reason: orNull(text(raw.data.f_motivo)),
          symptoms: joinLines(
            text(raw.data.f_sintomas),
            text(raw.data.f_hambre) &&
              `Hambre/saciedad: ${text(raw.data.f_hambre)}`,
          ),
          adherence: adherenceOf(raw.data.f_adherencia, issues, label),
          changes: joinLines(
            text(raw.data.f_medicacion) &&
              `Medicación y suplementos: ${text(raw.data.f_medicacion)}`,
            text(raw.data.f_actividad) &&
              `Actividad: ${text(raw.data.f_actividad)}`,
          ),
          indications: orNull(text(raw.data.f_objetivo)),
          observations: joinLines(
            text(raw.data.f_observaciones),
            text(raw.data.f_labs) &&
              `Laboratorios (importado): ${text(raw.data.f_labs)}`,
            text(raw.data.f_antecedentes) &&
              `Antecedentes (importado): ${text(raw.data.f_antecedentes)}`,
            basal && `Req. basal: ${basal} kcal`,
          ),
        },
        measurements: measurementsOf(raw.data, "f_peso_hab", issues, label),
      });
    }

    for (const [index, raw] of item.evolRows.entries()) {
      if (text(raw.data.source) === "consulta") continue;
      const label = `Fila de evolución ${index + 1}`;
      const values = [
        "peso",
        "talla",
        "grasa",
        "musculo",
        "visceral",
        "basal",
        "adherencia",
        "hambre",
        "actividad",
        "medic",
        "obs",
      ].some((key) => text(raw.data[key]));
      if (!values && !text(raw.data.fecha)) {
        plan.discardedEmptyRows += 1;
        continue;
      }
      const date = isoDateOrNull(raw.data.fecha);
      if (!date) {
        issues.push({
          level: "warning",
          message: `${label}: tiene datos pero no una fecha válida; no se importó.`,
        });
        plan.skippedConsultations += 1;
        continue;
      }
      if (dates.has(date)) {
        issues.push({
          level: "warning",
          message: `${label}: ya hay una consulta del ${date}; no se creó otra. Comparalas a mano.`,
        });
        plan.skippedConsultations += 1;
        continue;
      }
      if (
        parseNumber(raw.data.grasa) !== null ||
        parseNumber(raw.data.musculo) !== null ||
        parseNumber(raw.data.visceral) !== null
      )
        plan.notMigrated.bioimpedanceRows += 1;
      dates.add(date);
      const basal = text(raw.data.basal);
      consultations.push({
        legacyId: raw.id || `evol-${index}`,
        id: await deterministicUuid(
          organizationId,
          "evolucion",
          item.legacyId,
          raw.id || `evol-${index}`,
        ),
        origin: "evolucion",
        content: {
          consultation_at: atNoon(date),
          consultation_type: "control",
          reason: null,
          symptoms: orNull(
            text(raw.data.hambre) &&
              `Hambre/saciedad: ${text(raw.data.hambre)}`,
          ),
          adherence: adherenceOf(raw.data.adherencia, issues, label),
          changes: joinLines(
            text(raw.data.actividad) &&
              `Actividad: ${text(raw.data.actividad)}`,
            text(raw.data.medic) &&
              `Cambios de medicación y suplementos: ${text(raw.data.medic)}`,
          ),
          indications: null,
          observations: joinLines(
            text(raw.data.obs),
            basal && `Req. basal: ${basal} kcal`,
          ),
        },
        measurements: measurementsOf(raw.data, "peso", issues, label),
      });
    }

    consultations.sort((a, b) =>
      a.content.consultation_at.localeCompare(b.content.consultation_at),
    );
    if (consultations[0])
      consultations[0].content.consultation_type = "primera";

    const planned: PlannedPatient = {
      legacyId: item.legacyId,
      id: await deterministicUuid(organizationId, "paciente", item.legacyId),
      first_name: item.firstName,
      last_name: item.lastName,
      birth_date: birth,
      phone: orNull(item.phone),
      issues,
      blocked: issues.some((issue) => issue.level === "error"),
      consultations,
      appointments: [],
    };
    plan.patients.push(planned);
    byLegacy.set(item.legacyId, planned);
  }

  await attachAppointments(data, organizationId, byLegacy, plan, now);
  plan.patients.sort((a, b) =>
    `${a.last_name} ${a.first_name}`.localeCompare(
      `${b.last_name} ${b.first_name}`,
      "es-AR",
    ),
  );
  return plan;
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Hora de pared de Argentina como instante. El texto de LS es `AAAA-MM-DDTHH:mm` sin zona. */
function wallToInstant(wall: string) {
  const value = new Date(`${wall}:00-03:00`);
  return Number.isNaN(value.getTime()) ? null : value;
}

/** En la nube, `start_at` es la hora local guardada como si fuera UTC (inventario §8): se reinterpreta. */
function cloudToWall(raw: string) {
  const value = new Date(raw);
  if (Number.isNaN(value.getTime())) return null;
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}T${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}`;
}

async function attachAppointments(
  data: LegacyExport,
  organizationId: string,
  byLegacy: Map<string, PlannedPatient>,
  plan: ImportPlan,
  now: Date,
) {
  const events = new Map<string, { source: Rec; cloud: boolean }>();
  for (const entry of list(data.localStorage.consultorioEventos)) {
    const item = rec(entry);
    if (text(item.id))
      events.set(text(item.id), { source: item, cloud: false });
  }
  for (const row of list(data.supabase?.tables.events)) {
    const item = rec(row);
    if (text(item.id) && !events.has(text(item.id)))
      events.set(text(item.id), { source: item, cloud: true });
  }
  let reinterpreted = 0;
  for (const [legacyId, { source, cloud }] of events) {
    const owner = byLegacy.get(text(source.patientId ?? source.patient_id));
    if (!owner) {
      plan.skippedAppointments += 1;
      plan.issues.push({
        level: "warning",
        message: "Un turno no tiene un paciente importable y se omitió.",
      });
      continue;
    }
    const startWall = cloud
      ? cloudToWall(text(source.start_at))
      : text(source.start).slice(0, 16);
    const start = startWall ? wallToInstant(startWall) : null;
    const durationRaw = parseNumber(source.duration ?? source.duration_minutes);
    const duration =
      durationRaw !== null && Number.isFinite(durationRaw) && durationRaw > 0
        ? durationRaw
        : 45;
    const endWall = cloud
      ? cloudToWall(text(source.end_at))
      : text(source.end).slice(0, 16);
    const end =
      (endWall ? wallToInstant(endWall) : null) ??
      (start ? new Date(start.getTime() + duration * 60_000) : null);
    if (
      !start ||
      !end ||
      end <= start ||
      end.getTime() - start.getTime() > 12 * 3_600_000
    ) {
      plan.skippedAppointments += 1;
      owner.issues.push({
        level: "warning",
        message: "Un turno tiene fechas inválidas y no se importó.",
      });
      continue;
    }
    if (cloud) reinterpreted += 1;
    owner.appointments.push({
      legacyId,
      id: await deterministicUuid(organizationId, "turno", legacyId),
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      status: end < now ? "realizado" : "programado",
      notes:
        joinLines(
          [text(source.title), text(source.description), text(source.link)]
            .filter(Boolean)
            .join(" · "),
        )?.slice(0, 1000) ?? null,
    });
  }
  if (reinterpreted)
    plan.issues.push({
      level: "warning",
      message: `${reinterpreted} turnos vienen de la nube: se tomó la hora guardada como hora de Argentina. Confirmá con un par de turnos conocidos antes de importar.`,
    });
}
