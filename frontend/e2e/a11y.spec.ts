import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Accessibility regression guard (see docs/a11y-audit.md).
 *
 * Runs axe-core against the dashboard views that must stay free of critical
 * and serious violations: the overview with the shipment list and detail
 * panel, the buyer vault page, and the wallet connect modal. Any critical or
 * serious violation fails CI with the rule ids and affected node counts.
 */

const BLOCKING_IMPACTS = new Set(["critical", "serious"]);

async function stubBackend(page: Page) {
  await page.route("**/api/health", (route) => route.fulfill({ json: { ok: true } }));
  await page.route("**/api/events**", (route) => route.fulfill({ json: [] }));
  await page.route("**/v1/api/**", (route) => route.fulfill({ json: [] }));
}

async function expectNoBlockingViolations(page: Page, context: string) {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ""));
  const summary = blocking
    .map((violation) => `${violation.id} (${violation.impact}, ${violation.nodes.length} nodes): ${violation.help}`)
    .join("\n");
  expect(summary, `${context} reported blocking axe violations:\n${summary}`).toBe("");
}

test.beforeEach(async ({ page }) => {
  await stubBackend(page);
});

test("overview, shipment list and detail panel have no blocking axe violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toBeVisible();
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await expectNoBlockingViolations(page, "overview");
});

test("buyer vault page has no blocking axe violations", async ({ page }) => {
  await page.goto("/vault");
  await expect(page.getByRole("heading", { name: "Escrow vault" })).toBeVisible();
  await expectNoBlockingViolations(page, "buyer vault");
});

test("wallet connect modal has no blocking axe violations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /connect/i }).first().click();
  const modal = page.locator(".wallet-modal, [role='dialog']").first();
  await expect(modal).toBeVisible();
  await expectNoBlockingViolations(page, "wallet connect modal");
});
