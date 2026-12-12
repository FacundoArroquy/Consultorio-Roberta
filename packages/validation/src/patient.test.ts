import { expect, test } from "vitest";
import { patientSchema } from "./index";

const schema = patientSchema("2026-12-11");
const valid = {
  first_name: "  Paciente ",
  last_name: "Sintético",
  birth_date: "12/12/2008",
  national_id: "",
  phone: "",
  email: "",
  city: "",
  address: "",
  occupation: "",
  health_insurance: "",
  emergency_contact: "",
  responsible_professional_id: "a379791b-38fc-4554-8cc5-efc0779a0260",
  status: "activo",
};

test("normaliza el alta sin DNI ni teléfono", () => {
  expect(schema.parse(valid)).toMatchObject({
    first_name: "Paciente",
    birth_date: "2008-12-12",
    national_id: null,
    phone: null,
  });
});

test.each([
  { first_name: " " },
  { first_name: "x".repeat(81) },
  { birth_date: "29/02/2001" },
  { birth_date: "12/12/2026" },
  { national_id: "12.345.678" },
  { email: "sin-arroba" },
  { responsible_professional_id: "" },
  { status: "archivado" },
])("rechaza datos inválidos %o", (overrides) => {
  expect(schema.safeParse({ ...valid, ...overrides }).success).toBe(false);
});
