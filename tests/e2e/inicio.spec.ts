import process from "node:process";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const email = "profesional@example.test";

async function login(page: Page, password: string) {
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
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
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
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
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
});
