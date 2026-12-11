import { expect, test } from "@playwright/test";

test("muestra el inicio del Consultorio NutriFree", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Consultorio NutriFree" }),
  ).toBeVisible();
});
