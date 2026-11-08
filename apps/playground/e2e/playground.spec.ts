import { expect, test } from "@playwright/test";

test("playground loads architecture and supports zoom/selection", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "JsonFlow Playground" })).toBeVisible();
  await expect(page.getByLabel("JsonFlow diagram")).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await page.getByRole("button", { name: "Zoom +" }).click();
  await page.locator('[data-node-id="api"]').click();
  await expect(page.getByText(/Selection:\s*api/)).toBeVisible();
  await page.getByLabel("Example diagram").selectOption("cyclic");
  await expect(page.getByLabel("JsonFlow diagram")).toBeVisible();
});
