import AxeBuilder from "@axe-core/playwright";
import process from "node:process";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const email = "profesional@example.test";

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
