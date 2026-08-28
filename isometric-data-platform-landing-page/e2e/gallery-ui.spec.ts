import { test, expect } from '@playwright/test';

test.describe('Asset Gallery section (Part 37, TC-214-220)', () => {
  test('gallery section loads and shows either real asset cards or an honest empty state', async ({ page }) => {
    await page.goto('/studio#gallery');
    await expect(page.getByText('Generated Media Asset Gallery')).toBeVisible({ timeout: 10000 });

    const loading = page.getByText('Loading asset gallery...');
    await loading.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});

    const emptyState = page.getByText('No Media Assets Generated Yet');
    const canvas = page.locator('#gallery canvas');
    await expect(emptyState.or(canvas).first()).toBeVisible({ timeout: 15000 });
  });

  test('gallery legend documents the real free-tier providers, not the retired paid ones', async ({ page }) => {
    await page.goto('/studio#gallery');
    const canvas = page.locator('#gallery canvas');
    const hasCanvas = await canvas
      .waitFor({ state: 'visible', timeout: 12000 })
      .then(() => true)
      .catch(() => false);
    if (!hasCanvas) {
      test.skip(true, 'no real assets exist yet to render the legend against');
      return;
    }
    const legend = page.getByText(/Minds, Pollinations, Edge TTS/i);
    await expect(legend).toBeVisible();
    const bodyText = await page.textContent('body');
    expect(bodyText).not.toMatch(/OpenRouter|ElevenLabs/);
  });
});
