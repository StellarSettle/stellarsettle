import { test, expect } from '@playwright/test';

/**
 * Deep-link coverage for /shipments/:id (#356).
 *
 * Exercises the flows the acceptance criteria call out: hard refresh on a
 * shipment URL, direct navigation to an unknown id, and in-app lookup keeping
 * the URL shareable. Requires the same sandbox/backend/frontend prerequisites
 * as full-stack.spec.ts.
 */

const KNOWN_SHIPMENT = process.env.E2E_SHIPMENT_ID ?? 'ABC123';
const UNKNOWN_SHIPMENT = 'does-not-exist-404';

test.describe('Shipment deep links', () => {
  test('hard refresh on /shipments/:id loads the shipment detail', async ({ page }) => {
    // A full page.goto models a hard refresh / direct navigation, not SPA routing.
    await page.goto(`/shipments/${KNOWN_SHIPMENT}`);

    await expect(page.getByTestId('shipment-detail')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('shipment-detail')).toContainText(KNOWN_SHIPMENT);
  });

  test('unknown shipment id renders the 404 state', async ({ page }) => {
    await page.goto(`/shipments/${UNKNOWN_SHIPMENT}`);

    await expect(page.getByTestId('shipment-not-found')).toBeVisible({ timeout: 30_000 });
  });

  test('in-app lookup updates the URL so it can be shared', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel(/shipment id/i).fill(KNOWN_SHIPMENT);
    await page.getByRole('button', { name: /look ?up|search/i }).click();

    await expect(page).toHaveURL(new RegExp(`/shipments/${KNOWN_SHIPMENT}$`));
  });
});
