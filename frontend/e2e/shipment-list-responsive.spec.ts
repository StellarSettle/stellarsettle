import { expect, test } from "@playwright/test";
import { E2E_BACKEND_URL } from "../playwright.config";

/**
 * Issue #353: responsive shipment record layout.
 *
 * Covers both documented breakpoints:
 *  - 375 px: the shipment table turns into stacked cards, every column is
 *    still visible via its `data-label`, and the page never scrolls sideways.
 *  - 1280 px: the desktop table layout is unchanged (header row visible).
 */

async function mockBackend(page: import("@playwright/test").Page) {
  await page.route(`${E2E_BACKEND_URL}/api/health`, (route) => route.fulfill({ json: { ok: true } }));
  await page.route(`${E2E_BACKEND_URL}/api/events**`, (route) => route.fulfill({ json: [] }));
}

test.beforeEach(async ({ page }) => {
  await mockBackend(page);
});

test("has no horizontal scroll and keeps all shipment data visible at 375 px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto("/");
  await expect(page.locator(".table-panel")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  // Card layout: header row hidden, each cell labelled with its column name.
  await expect(page.locator(".table-wrap thead")).toBeHidden();
  const labelledCells = page.locator('.table-wrap td[data-label]:not(.table-empty)');
  const count = await labelledCells.count();
  for (let i = 0; i < count; i++) {
    await expect(labelledCells.nth(i)).toBeVisible();
  }

  await expect(page).toHaveScreenshot("shipment-list-375.png");
});

test("keeps the desktop table layout at 1280 px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(page.locator(".table-panel")).toBeVisible();
  await expect(page.locator(".table-wrap thead")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  await expect(page).toHaveScreenshot("shipment-list-1280.png");
});
