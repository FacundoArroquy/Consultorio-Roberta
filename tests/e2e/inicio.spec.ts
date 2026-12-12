import AxeBuilder from "@axe-core/playwright";
import process from "node:process";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import type { APIRequestContext, Page } from "@playwright/test";

const email = "profesional@example.test";
const organizationId = "212a2983-fe35-47ff-8cdc-bb7b69200328";
const professionalId = "b6d789f5-8684-4e9c-971f-fce3f4a11a1b";

async function login(page: Page, password: string) {
  await page.getByLabel("Correo").fill(email);
  await page
    .getByLabel("Contraseña (obligatorio)", { exact: true })
    .fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test("redirige una ruta privada al login antes de mostrar el inicio", async ({
  page,
}) => {
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "Ingresá al consultorio" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Consultorio NutriFree" }),
  ).toHaveCount(0);
});

test("rechaza las credenciales inválidas", async ({ page }) => {
  await page.goto("/login");
  await login(page, "contraseña-intencionalmente-incorrecta");
  await expect(page.getByRole("alert")).toHaveText(
    "El correo o la contraseña no son correctos.",
  );
  await expect(page).toHaveURL(/\/login$/);
});

test("inicia sesión, carga la organización y protege el historial tras cerrar sesión", async ({
  page,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password)
    throw new Error("Ejecutá pnpm test:e2e para preparar la cuenta local.");

  await page.goto("/inicio?origen=prueba");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  await expect(page).toHaveURL(/\/inicio\?origen=prueba$/);
  await expect(page.getByText("Consultorio de prueba")).toBeVisible();
  await expect(page.getByText("Administración", { exact: true })).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Consultorio NutriFree" }),
  ).toBeVisible();
  await page.goto("/inicio?origen=segunda-visita");
  await page.getByRole("button", { name: "Cuenta", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Cuenta" })
    .getByRole("button", { name: "Cerrar sesión" })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "Consultorio NutriFree" }),
  ).toHaveCount(0);
});

test("Supabase Auth rechaza el registro público", async ({ request }) => {
  const response = await request.post(
    `${process.env.VITE_SUPABASE_URL}/auth/v1/signup`,
    {
      headers: {
        apikey: process.env.VITE_SUPABASE_ANON_KEY ?? "",
        "X-Supabase-Api-Version": "2024-01-01",
      },
      data: {
        email: "registro-publico@example.test",
        password: "registro-intencional-de-prueba",
      },
    },
  );
  expect(response.ok()).toBe(false);
  expect(await response.json()).toMatchObject({ code: "signup_disabled" });
});

test("el layout de escritorio funciona con teclado y cumple los controles axe AA", async ({
  page,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");

  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Ingresá al consultorio" }),
  ).toBeVisible();
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
  expect(
    (await new AxeBuilder({ page }).withTags(tags).analyze()).violations,
  ).toEqual([]);
  await login(page, password);
  await expect(
    page.getByRole("heading", { name: "Consultorio NutriFree" }),
  ).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Navegación principal" });
  await expect(nav.getByRole("link", { name: "Inicio" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.locator("time")).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Saltar al contenido" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  await page.keyboard.press("/");
  const search = page.getByRole("dialog", { name: "Buscar pacientes" });
  await expect(search).toBeVisible();
  await expect(search.getByRole("button", { name: "Cerrar" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(search).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Buscar pacientes" }),
  ).toBeFocused();
  expect(
    (await new AxeBuilder({ page }).withTags(tags).analyze()).violations,
  ).toEqual([]);

  await nav.getByRole("link", { name: "Pacientes" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Pacientes", exact: true }),
  ).toBeVisible();
  await expect(nav.getByRole("link", { name: "Pacientes" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("el menú de 360 px se puede abrir, cerrar y navegar sin desplazamiento horizontal", async ({
  page,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/login");
  await login(page, password);
  await expect(
    page.getByRole("heading", { name: "Consultorio NutriFree" }),
  ).toBeVisible();
  const menuButton = page.getByRole("button", { name: "Abrir menú" });
  await menuButton.focus();
  await page.keyboard.press("Enter");

  const menu = page.getByRole("dialog", { name: "Menú" });
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole("button", { name: "Cerrar", exact: true }),
  ).toBeFocused();
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
  expect(
    (await new AxeBuilder({ page }).withTags(tags).analyze()).violations,
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(menuButton).toBeFocused();
  await menuButton.click();
  await menu.getByRole("link", { name: "Calendario" }).click();
  await expect(menu).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Calendario", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("crea un paciente sin DNI, con confirmación y protección de cambios", async ({
  page,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");

  await page.goto("/pacientes/nuevo");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  await expect(
    page.getByRole("heading", { name: "Nuevo paciente" }),
  ).toBeVisible();
  await page.getByLabel("Nombre (obligatorio)", { exact: true }).fill("Caso");
  await page.getByLabel("Apellido").fill("Sintético");
  await page.getByLabel("Fecha de nacimiento").fill("12/12/2008");
  await expect(page.getByText(/Edad calculada:/)).toBeVisible();
  await page.getByRole("link", { name: "Cancelar" }).click();
  const warning = page.getByRole("dialog", {
    name: "Tenés cambios sin guardar",
  });
  await expect(warning).toBeVisible();
  await warning.getByRole("button", { name: "Seguir editando" }).click();
  await expect(
    page.getByLabel("Nombre (obligatorio)", { exact: true }),
  ).toHaveValue("Caso");
  await page.getByRole("button", { name: "Guardar y abrir ficha" }).click();

  await expect(page).toHaveURL(/\/pacientes\/[0-9a-f-]{36}\/ficha$/);
  await expect(
    page.getByRole("heading", { name: "Caso Sintético" }),
  ).toBeVisible();
  await expect(page.getByText("Paciente creado.")).toBeVisible();

  await page
    .getByLabel("Motivo de consulta", { exact: true })
    .fill("Motivo de prueba");
  await page.getByRole("button", { name: "Guardar motivo" }).click();
  await expect(page.getByText("Sección guardada.")).toBeVisible();

  await page.getByRole("link", { name: "Anamnesis" }).click();
  await page.getByLabel("Desayuno", { exact: true }).fill("Desayuno sintético");
  await page.getByRole("button", { name: "Guardar anamnesis" }).click();
  await expect(page.getByText("Sección guardada.")).toBeVisible();
  const assessment = page
    .locator("details")
    .filter({ hasText: "Desayuno sintético" });
  await assessment.locator("summary").click();
  await expect(assessment.getByText("Desayuno sintético")).toBeVisible();

  await page.getByRole("link", { name: "Criterio profesional" }).click();
  await page.getByLabel("Diagnóstico nutricional").fill("Criterio sintético");
  await page
    .getByRole("button", { name: "Guardar criterio profesional" })
    .click();
  await expect(page.getByText("Sección guardada.")).toBeVisible();
  const criteriaUrl = page.url();
  await page.getByRole("link", { name: "Ficha", exact: true }).click();
  await expect(page).toHaveURL(/\/ficha$/);
  await expect(
    page.locator('textarea[name="consultation_reason"]'),
  ).toHaveValue("Motivo de prueba");

  await page.getByRole("link", { name: "Cambiar paciente" }).click();
  await page.getByRole("button", { name: /Archivar a Caso Sintético/ }).click();
  await page
    .getByRole("dialog", { name: /¿Archivar a/ })
    .getByRole("button", { name: "Archivar paciente" })
    .click();
  await expect(page.getByText("Paciente archivado.")).toBeVisible();
  await page.getByLabel("Estado", { exact: true }).selectOption("archivado");
  await page
    .getByRole("button", { name: /Restaurar a Caso Sintético/ })
    .click();
  await expect(page.getByText("Paciente restaurado.")).toBeVisible();
  await page.goto(criteriaUrl);
  await expect(
    page.locator('textarea[name="nutritional_diagnosis"]'),
  ).toHaveValue("Criterio sintético");
});
test("busca, edita, archiva y restaura un paciente", async ({ page }) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");

  await page.goto("/pacientes");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  await page.getByRole("button", { name: "Buscar pacientes" }).click();
  const globalSearch = page.getByRole("dialog", { name: "Buscar pacientes" });
  await globalSearch.getByLabel(/Nombre, apellido o DNI/).fill("Paciente Uno");
  await globalSearch.getByRole("button", { name: "Buscar" }).click();
  const listing = page.getByRole("table", { name: "Listado de pacientes" });
  await expect(
    listing.getByRole("link", { name: "Paciente Uno Sintético", exact: true }),
  ).toBeVisible();
  await expect(
    listing.getByRole("link", { name: "Paciente Dos Sintético", exact: true }),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/\/pacientes$/);

  await listing.getByRole("link", { name: /Editar a Paciente Uno/ }).click();
  await expect(
    page.getByRole("heading", { name: "Editar datos administrativos" }),
  ).toBeVisible();
  await page
    .getByLabel("Nombre (obligatorio)", { exact: true })
    .fill("Paciente Uno Editado");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(
    page.getByRole("heading", {
      name: "Paciente Uno Editado Sintético",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Volver a Pacientes" }).click();

  await listing
    .getByRole("button", { name: /Archivar a Paciente Uno Editado/ })
    .click();
  await page
    .getByRole("dialog", { name: /¿Archivar a/ })
    .getByRole("button", { name: "Archivar paciente" })
    .click();
  await expect(page.getByText("Paciente archivado.")).toBeVisible();
  await expect(
    listing.getByRole("link", {
      name: "Paciente Uno Editado Sintético",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.getByLabel("Estado", { exact: true }).selectOption("archivado");
  await expect(
    listing.getByRole("link", {
      name: "Paciente Uno Editado Sintético",
      exact: true,
    }),
  ).toBeVisible();
  await listing
    .getByRole("button", { name: /Restaurar a Paciente Uno Editado/ })
    .click();
  await expect(page.getByText("Paciente restaurado.")).toBeVisible();
  await page.getByLabel("Estado", { exact: true }).selectOption("activo");
  await expect(
    listing.getByRole("link", {
      name: "Paciente Uno Editado Sintético",
      exact: true,
    }),
  ).toBeVisible();
});

test("advierte un posible duplicado y permite abrir la ficha existente", async ({
  page,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");

  await page.goto("/pacientes/nuevo");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  await page
    .getByLabel("Nombre (obligatorio)", { exact: true })
    .fill("Paciente Dos");
  await page.getByLabel("Apellido").fill("Sintético");
  await page.getByLabel("Fecha de nacimiento").fill("12/12/2008");
  await page.getByRole("button", { name: "Guardar y abrir ficha" }).click();
  const duplicate = page.getByRole("dialog", {
    name: "Puede que ya exista este paciente",
  });
  await expect(duplicate).toBeVisible();
  await expect(
    duplicate.getByRole("button", { name: "Es otra persona, continuar" }),
  ).toBeVisible();
  await duplicate
    .getByRole("link", { name: /Abrir la existente de Paciente Dos/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Paciente Dos Sintético", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Paciente creado.")).toHaveCount(0);
});

test("mantiene el contexto del paciente y muestra el mismo estado para una ficha inválida", async ({
  page,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");
  await page.goto("/pacientes/e4fa956e-df74-4fbf-b1ec-4dad42d5b002/ficha");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  const header = page.getByRole("region", { name: "Paciente actual" });
  await expect(
    header.getByRole("heading", { name: "Paciente Dos Sintético" }),
  ).toBeVisible();
  await expect(header.getByText("Última consulta: —")).toBeVisible();
  await header.getByRole("link", { name: "Cambiar paciente" }).click();
  await page
    .getByRole("link", { name: "Paciente Tres Sintético", exact: true })
    .click();
  await expect(
    header.getByRole("heading", { name: "Paciente Tres Sintético" }),
  ).toBeVisible();
  await expect(page.getByText("Paciente Dos Sintético")).toHaveCount(0);
  await page.goto("/pacientes/no-es-uuid/ficha");
  await expect(
    page.getByRole("heading", { name: "No encontramos este paciente" }),
  ).toBeVisible();
});
test("guarda antecedentes y un cambio de dosis con historial", async ({
  page,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");
  await page.goto("/pacientes/e4fa956e-df74-4fbf-b1ec-4dad42d5b002/ficha");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  await page
    .getByLabel("Motivo de consulta", { exact: true })
    .fill("Motivo sintético de prueba");
  await page.getByRole("button", { name: "Guardar motivo" }).click();
  await expect(page.getByText("Sección guardada.")).toBeVisible();
  await page.getByRole("link", { name: "Medicación y suplementos" }).click();
  await page
    .getByLabel("Nombre (obligatorio)", { exact: true })
    .fill("Medicación sintética");
  await page.getByLabel("Dosis", { exact: true }).fill("Dosis anterior");
  await page.getByLabel("Fecha de inicio").fill("01/01/2026");
  await page.getByRole("button", { name: "Guardar registro" }).click();
  const current = page.getByRole("table", { name: "Medicación · Vigente" });
  await expect(current.getByText("Dosis anterior")).toBeVisible();
  await current.getByRole("button", { name: "Cambiar dosis" }).click();
  await page.getByLabel("Dosis", { exact: true }).fill("Dosis nueva");
  await page.getByLabel("Fecha de cierre").fill("01/02/2026");
  await page.getByRole("button", { name: "Guardar registro" }).click();
  await expect(current.getByText("Dosis nueva")).toBeVisible();
  await expect(
    page
      .getByRole("table", { name: "Medicación · Historial" })
      .getByText("Dosis anterior"),
  ).toBeVisible();
});
test("guarda una consulta sintética, la cierra y registra una corrección", async ({
  page,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");
  await page.goto("/pacientes/e4fa956e-df74-4fbf-b1ec-4dad42d5b002/consultas");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  await page.getByLabel("Peso (kg)", { exact: true }).fill("80");
  await page.getByLabel("Talla (cm)", { exact: true }).fill("180");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByText("24,7 kg/m²")).toBeVisible();
  await page.getByRole("button", { name: "Finalizar consulta" }).click();
  await page.getByRole("button", { name: "Confirmar finalización" }).click();
  await expect(
    page.getByRole("heading", { name: /Consulta finalizada/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Corregir consulta" }).click();
  await page.getByLabel("Nuevo valor").fill("Motivo sintético corregido");
  await page
    .getByLabel("Motivo de la corrección")
    .fill("Corrección sintética de prueba");
  await page.getByRole("button", { name: "Guardar corrección" }).click();
  await expect(
    page.getByText("Motivo sintético corregido", { exact: true }),
  ).toBeVisible();
});

test("guarda un objetivo y deja la confirmación del estado a la profesional", async ({
  page,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");
  await page.goto("/pacientes/e4fa956e-df74-4fbf-b1ec-4dad42d5b002/evolucion");
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  await page.getByRole("button", { name: "Nuevo objetivo" }).click();
  await page.getByLabel("Valor objetivo").fill("75,5");
  await page.getByRole("button", { name: "Guardar objetivo" }).click();
  await expect(page.getByText("75,5 kg", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Activo ·/)).toBeVisible();
  await page.getByRole("button", { name: "Editar objetivo" }).click();
  await page.getByLabel("Estado", { exact: true }).selectOption("cumplido");
  await page.getByRole("button", { name: "Guardar objetivo" }).click();
  await expect(page.getByText(/^Cumplido ·/)).toBeVisible();
  await page.getByRole("button", { name: "Archivar objetivo" }).click();
  await expect(page.getByText("No hay objetivos definidos.")).toBeVisible();
});

const evolutionPatientId = "e4fa956e-df74-4fbf-b1ec-4dad42d5b0e1";
const evolutionDevice = "Omron sintético E2E";

async function seedPatient(
  request: APIRequestContext,
  password: string,
  id: string,
  firstName: string,
) {
  const url = process.env.VITE_SUPABASE_URL;
  const apikey = process.env.VITE_SUPABASE_ANON_KEY ?? "";
  const session = await request.post(`${url}/auth/v1/token`, {
    params: { grant_type: "password" },
    headers: { apikey },
    data: { email, password },
  });
  expect(session.ok()).toBe(true);
  const token: { access_token: string } = await session.json();
  const headers = {
    apikey,
    Authorization: `Bearer ${token.access_token}`,
  };
  async function send(
    method: "post" | "patch",
    path: string,
    data: unknown,
    prefer = "return=minimal",
  ) {
    const response = await request[method](`${url}/rest/v1/${path}`, {
      headers: { ...headers, Prefer: prefer },
      data,
    });
    expect(response.ok(), `${path}: ${await response.text()}`).toBe(true);
  }
  await send(
    "post",
    "patients?on_conflict=id",
    {
      id,
      organization_id: organizationId,
      first_name: firstName,
      last_name: "Sintético",
      birth_date: "1985-05-05",
      responsible_professional_id: professionalId,
    },
    "resolution=ignore-duplicates,return=minimal",
  );
  return { send, headers, url };
}

test("muestra tarjetas, tabla y gráficos de un paciente con varias consultas", async ({
  page,
  request,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");
  const { send, headers, url } = await seedPatient(
    request,
    password,
    evolutionPatientId,
    "Paciente Evolución",
  );
  const organization = await request.get(
    `${url}/rest/v1/organizations?id=eq.${organizationId}&select=bioimpedance_devices`,
    { headers },
  );
  const devices: { bioimpedance_devices: { model: string }[] | null }[] =
    await organization.json();
  const current = devices[0]?.bioimpedance_devices ?? [];
  if (!current.some(({ model }) => model === evolutionDevice))
    await send("patch", `organizations?id=eq.${organizationId}`, {
      bioimpedance_devices: [
        ...current,
        { model: evolutionDevice, muscle_pct_compatible: false },
      ],
    });
  await send(
    "patch",
    `clinical_goals?patient_id=eq.${evolutionPatientId}&archived_at=is.null`,
    { archived_at: new Date().toISOString() },
  );
  const consultations = [
    ["e1", "2026-09-01", { weight_kg: 85, height_cm: 180, waist_cm: 90 }],
    ["e2", "2026-10-01", { weight_kg: 82, height_cm: 180 }],
    ["e3", "2026-11-01", { weight_kg: 80, height_cm: 180, waist_cm: 86 }],
  ] as const;
  for (const [suffix, day, measurements] of consultations) {
    await send("post", "rpc/guardar_consulta", {
      p_id: `88880000-0000-4000-8000-0000000000${suffix}`,
      p_organization_id: organizationId,
      p_patient_id: evolutionPatientId,
      p_content: {
        consultation_at: `${day}T09:00:00-03:00`,
        consultation_type: suffix === "e1" ? "primera" : "control",
      },
      p_measurements: measurements,
    });
  }
  await send(
    "post",
    "bioimpedance_assessments?on_conflict=consultation_id",
    [
      ["e2", "2026-10-01", 30],
      ["e3", "2026-11-01", 27.5],
    ].map(([suffix, day, fat]) => ({
      organization_id: organizationId,
      patient_id: evolutionPatientId,
      consultation_id: `88880000-0000-4000-8000-0000000000${suffix}`,
      measured_on: day,
      device_model: evolutionDevice,
      weight_kg: 81,
      body_fat_pct: fat,
      skeletal_muscle_pct: 35,
      visceral_fat_level: 9,
    })),
    "resolution=ignore-duplicates,return=minimal",
  );

  await page.goto(`/pacientes/${evolutionPatientId}/evolucion`);
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  await expect(
    page.getByRole("heading", { name: "Evolución", exact: true }),
  ).toBeVisible();
  const summary = page.getByRole("region", { name: "Resumen por indicador" });
  const weight = summary.locator("section", {
    has: page.getByRole("heading", { name: "Peso", exact: true }),
  });
  await expect(weight).toContainText("80,0 kg");
  await expect(weight).toContainText("Último valor válido, al 01/11/2026");
  await expect(weight).toContainText("85,0 kg · 01/09/2026");
  await expect(weight).toContainText("Bajó −5,0 kg · −5,88 %");
  await expect(weight).toContainText("61 días");
  await expect(weight).toContainText(
    "Incluye valores de una consulta en borrador.",
  );
  const fat = summary.locator("section", {
    has: page.getByRole("heading", { name: "Grasa corporal", exact: true }),
  });
  await expect(fat).toContainText("Estimación Omron");
  await expect(fat).toContainText("Bajó −2,5 pp");
  await expect(fat).not.toContainText("−8,33 %");

  const table = page.getByRole("table", { name: "Evolución por consulta" });
  await expect(table.getByRole("row")).toHaveCount(4);
  const middle = table.getByRole("row").filter({ hasText: "01/10/2026" });
  await expect(middle.getByLabel("sin dato")).toHaveCount(1);
  await expect(middle).toContainText("82,0");
  await expect(middle).toContainText(evolutionDevice);

  await page
    .getByLabel("Comparar con", { exact: true })
    .selectOption("anterior");
  await expect(weight).toContainText("Bajó −2,0 kg · −2,44 %");
  await expect(weight).toContainText("82,0 kg · 01/10/2026");
  await page.getByLabel("Desde", { exact: true }).fill("2026-10-01");
  await page
    .getByLabel("Comparar con", { exact: true })
    .selectOption("inicial");
  await expect(table.getByRole("row")).toHaveCount(3);
  await expect(weight).toContainText("82,0 kg · 01/10/2026");
  await expect(weight).toContainText("31 días");
  await page.getByRole("button", { name: "Quitar fechas" }).click();
  await expect(table.getByRole("row")).toHaveCount(4);

  const weightChart = page.getByRole("img", {
    name: /Gráfico de líneas: Peso \(kg\)/,
  });
  await expect(weightChart).toBeVisible();
  await expect(weightChart.locator("path.recharts-line-curve")).toHaveCount(1);
  await expect(
    page.getByRole("img", {
      name: /Gráfico de líneas: Masa grasa y masa libre de grasa \(kg\)/,
    }),
  ).toBeVisible();
  const chart = weightChart.locator("xpath=ancestor::figure");
  await chart.getByRole("button", { name: "Ver como tabla" }).click();
  const alternative = page.getByRole("table", {
    name: "Peso (kg): valores por consulta",
  });
  await expect(alternative.getByRole("row")).toHaveCount(4);
  await expect(alternative).toContainText("85");
  await expect(alternative).not.toContainText("81");

  await page.getByRole("button", { name: "Nuevo objetivo" }).click();
  await page.getByLabel("Valor objetivo").fill("75");
  await page.getByRole("button", { name: "Guardar objetivo" }).click();
  await expect(weight).toContainText("Distancia al objetivo (75,0 kg)");
  await expect(weight).toContainText("+5,0 kg");
  await expect(chart).toContainText("Objetivo 75,0 kg");
  await page.getByRole("button", { name: "Editar objetivo" }).click();
  await page.getByLabel("Forma del objetivo").selectOption("rango");
  await page.getByLabel("Mínimo").fill("72");
  await page.getByLabel("Máximo").fill("78");
  await page.getByRole("button", { name: "Guardar objetivo" }).click();
  await expect(weight).toContainText("Objetivo con rango (72,0 kg a 78,0 kg)");
  await expect(weight).toContainText(
    "La distancia a un rango todavía no se calcula.",
  );
  await page.getByRole("button", { name: "Archivar objetivo" }).click();
  await expect(page.getByText("No hay objetivos definidos.")).toBeVisible();
  await expect(weight).not.toContainText("objetivo");

  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
  expect(
    (await new AxeBuilder({ page }).withTags(tags).analyze()).violations,
  ).toEqual([]);

  await table
    .getByRole("link", { name: "Abrir la consulta del 01/10/2026" })
    .click();
  await expect(page).toHaveURL(
    /\/consultas\/88880000-0000-4000-8000-0000000000e2$/,
  );
  await expect(page.getByLabel("Peso (kg)", { exact: true })).toHaveValue("82");
  await expect(page.getByLabel("Fecha de consulta")).toHaveValue("01/10/2026");
  await expect(
    page
      .getByRole("navigation", { name: "Secciones del paciente" })
      .getByRole("link", { name: "Consultas", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.goto(
    `/pacientes/${evolutionPatientId}/consultas/00000000-0000-4000-8000-000000000000`,
  );
  await expect(page.getByRole("alert")).toContainText(
    "No encontramos esa consulta.",
  );
});

test("la primera consulta aparece sola en Evolución sin duplicarse", async ({
  page,
  request,
}) => {
  const password = process.env.E2E_PASSWORD;
  if (!password) throw new Error("Falta la cuenta sintética.");
  const patientId = randomUUID();
  await seedPatient(request, password, patientId, "Paciente Nuevo");

  await page.goto(`/pacientes/${patientId}/evolucion`);
  await expect(page).toHaveURL(/\/login$/);
  await login(page, password);
  await expect(
    page.getByText("Todavía no hay datos para mostrar"),
  ).toBeVisible();
  await expect(
    page.getByText("Cuando cargues la primera consulta, la vas a ver acá."),
  ).toBeVisible();

  await page.getByRole("link", { name: "Nueva consulta" }).click();
  await page.getByLabel("Peso (kg)", { exact: true }).fill("80,5");
  await page.getByLabel("Talla (cm)", { exact: true }).fill("180");
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByText("Sección guardada.")).toBeVisible();
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(page.getByText("Sección guardada.")).toBeVisible();

  await page.getByRole("link", { name: "Evolución", exact: true }).click();
  const weight = page
    .getByRole("region", { name: "Resumen por indicador" })
    .locator("section", {
      has: page.getByRole("heading", { name: "Peso", exact: true }),
    });
  await expect(weight).toContainText("80,5 kg");
  await expect(weight.getByText("—")).toHaveCount(2);
  await expect(
    page.getByText("Con el próximo control vas a ver las diferencias."),
  ).toBeVisible();
  const table = page.getByRole("table", { name: "Evolución por consulta" });
  await expect(table.getByRole("row")).toHaveCount(2);
  await expect(table.getByRole("row").nth(1)).toContainText("Borrador");
  await page.getByRole("link", { name: "Consultas", exact: true }).click();
  await expect(
    page.getByLabel("Consulta guardada").locator("option"),
  ).toHaveCount(2);
});

test("recupera la contraseña mediante el correo de Supabase Auth", async ({
  page,
  request,
}) => {
  const mailpit = process.env.E2E_MAILPIT_URL;
  const recoveryPassword = process.env.E2E_RECOVERY_PASSWORD;
  if (!mailpit || !recoveryPassword)
    throw new Error("Falta el entorno local de recuperación.");

  async function messageIds(): Promise<string[]> {
    const response = await request.get(`${mailpit}/api/v1/messages`);
    const result: { messages: { ID: string; To: { Address: string }[] }[] } =
      await response.json();
    return result.messages
      .filter((message) =>
        message.To.some((recipient) => recipient.Address === email),
      )
      .map((message) => message.ID);
  }

  const previous = new Set(await messageIds());
  await page.goto("/login");
  await page.getByRole("link", { name: "Olvidé mi contraseña" }).click();
  await expect(
    page.getByRole("heading", { name: "Recuperá tu contraseña" }),
  ).toBeVisible();
  await page.getByLabel("Correo").fill(email);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Si el correo está habilitado",
  );

  let id: string | undefined;
  await expect
    .poll(async () => {
      id = (await messageIds()).find((candidate) => !previous.has(candidate));
      return Boolean(id);
    })
    .toBe(true);
  const response = await request.get(`${mailpit}/api/v1/message/${id}`);
  const message: { HTML: string } = await response.json();
  const verifyLink = [...message.HTML.matchAll(/href="([^"]+)"/g)]
    .map((match) => match[1].replaceAll("&amp;", "&"))
    .find((link) =>
      link.startsWith(`${process.env.VITE_SUPABASE_URL}/auth/v1/verify?`),
    );
  if (!verifyLink)
    throw new Error("Mailpit no recibió el enlace de recuperación esperado.");

  await page.goto(verifyLink);
  await expect(
    page.getByRole("heading", { name: "Elegí tu contraseña" }),
  ).toBeVisible();
  await page.getByLabel("Contraseña nueva").fill(recoveryPassword);
  await page.getByRole("button", { name: "Guardar contraseña" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await login(page, recoveryPassword);
  await expect(page.getByText("Consultorio de prueba")).toBeVisible();
  await page.getByRole("button", { name: "Cuenta", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Cuenta" })
    .getByRole("button", { name: "Cerrar sesión" })
    .click();
});
