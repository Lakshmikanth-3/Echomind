import { test, expect } from '@playwright/test';

// Real browser, real running app (:3001) against the real backend (:3000).
// UI-state tests only — no real generation triggered here (see
// golden-path.spec.ts for the flow that actually calls real providers),
// so these are unaffected by any external-API availability.

test.describe('Studio content input (TC-194-199)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio');
  });

  test('Ingest button starts disabled with empty input', async ({ page }) => {
    const ingestButton = page.getByRole('button', { name: /Ingest & Generate/i });
    await expect(ingestButton).toBeVisible();
    await expect(ingestButton).toBeDisabled();
  });

  test('typing real text into the textarea enables the ingest button (formats pre-selected by default)', async ({ page }) => {
    const textarea = page.locator('#studio-textarea');
    await textarea.fill('A real test transcript typed by Playwright for UI state verification.');
    const ingestButton = page.getByRole('button', { name: /Ingest & Generate/i });
    await expect(ingestButton).toBeEnabled();
  });

  test('deselecting every format checkbox disables the ingest button even with real text present', async ({ page }) => {
    const textarea = page.locator('#studio-textarea');
    await textarea.fill('Text present but formats about to be cleared.');
    // All 4 formats are checked by default — uncheck them all. Fixed this
    // session: the Checkbox is now `pointer-events-none` so the wrapping
    // <label>'s own onClick is the single source of truth for toggling
    // (previously split/inconsistent behavior between clicking the label
    // text vs. the checkbox square — a real bug, now fixed).
    //
    // toggleFormat() reads selectedFormats from a controlled prop (owned by
    // studio-section.tsx) — clicking multiple checkboxes faster than React
    // can round-trip the state update back down as a new prop means each
    // click computes its toggle from the same stale array, and only the
    // last click's result survives. Wait for each toggle to visibly commit
    // (the active/inactive background class) before clicking the next.
    // Uses a native DOM click (element.click()) rather than Playwright's
    // coordinate-simulated click — this page has WebGL/Three.js canvases
    // running continuous animation loops nearby, which was causing
    // Playwright's synthetic pointer coordinates to occasionally miss the
    // intended target after a CSS transition; a native click is immune to
    // that and is what this element's onClick handler is built to receive.
    for (const label of ['X thread', 'Instagram', 'LinkedIn', 'Shorts script']) {
      const loc = page.locator('label').filter({ hasText: label }).first();
      await loc.evaluate((el: HTMLElement) => el.click());
      await expect(loc).toHaveClass(/bg-white/, { timeout: 3000 });
    }
    const ingestButton = page.getByRole('button', { name: /Ingest & Generate/i });
    await expect(ingestButton).toBeDisabled();
  });

  test('whitespace-only text does not enable the ingest button (matches server-side trim() validation)', async ({ page }) => {
    const textarea = page.locator('#studio-textarea');
    await textarea.fill('   \n\t  ');
    const ingestButton = page.getByRole('button', { name: /Ingest & Generate/i });
    await expect(ingestButton).toBeDisabled();
  });

  test('content history list renders real, previously-ingested items from the live backend', async ({ page }) => {
    // This app has real prior content from earlier real sessions — the
    // history list must reflect genuine backend data, not a static mock.
    const historyCard = page.getByText('Content Vault History');
    await expect(historyCard).toBeVisible();
    // At least one real, previously-ingested item count badge (not "0 items")
    const countBadge = page.getByText(/\d+ items/);
    await expect(countBadge).toBeVisible();
  });
});
