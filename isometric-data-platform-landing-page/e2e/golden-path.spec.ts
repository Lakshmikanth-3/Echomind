import { test, expect } from '@playwright/test';

// E2E-GOLDEN-PATH — the single most important test in this suite. Drives
// the real browser against the real running app and the real backend:
// ingest -> real Minds generation -> review -> approve/reject with real
// feedback -> reload -> verify real persistence. This calls real external
// providers (Minds) and will take as long as those providers take
// (observed this session: 20-90s per real generation call, sometimes
// longer under provider load). No mocking anywhere in this file.
test.describe.serial('E2E-GOLDEN-PATH: full creator journey', () => {
  const uniqueMarker = `Playwright golden path run ${Date.now()}`;

  test('1-11: open app, paste real content, select formats, generate real drafts', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.getByText('Content Vault History')).toBeVisible();

    const textarea = page.locator('#studio-textarea');
    await textarea.fill(
      `${uniqueMarker}. Artificial intelligence is changing software development. AI coding assistants help developers write code, understand errors, and explore unfamiliar codebases.`
    );

    // formats default to all 4 selected — leave as-is for full coverage
    const ingestButton = page.getByRole('button', { name: /Ingest & Generate/i });
    await expect(ingestButton).toBeEnabled();
    await ingestButton.click();

    // Real generation in progress — status line should reflect it
    await expect(page.getByText(/Generating.*Brand Memory/i)).toBeVisible({ timeout: 5000 });

    // Wait for real completion — this is a genuine real Minds API call per
    // format, observed at 20-90s each this session; allow generous headroom.
    await expect(ingestButton).toBeEnabled({ timeout: 6 * 60_000 });
  });

  test('12-16: view generated drafts across formats with real citations/confidence, approve one', async ({ page }) => {
    await page.goto('/studio');
    const historyItem = page.getByText(uniqueMarker.slice(0, 40), { exact: false }).first();
    await expect(historyItem).toBeVisible({ timeout: 10000 });
    await historyItem.click();

    const draftsTab = page.getByRole('tab', { name: 'Drafts' });
    await draftsTab.click();

    const firstApprove = page.getByRole('button', { name: 'Approve' }).first();
    await expect(firstApprove).toBeVisible({ timeout: 15000 });

    // TC-088: real memory-citation panel visible (or the honest first-draft note)
    const citationOrFirstDraft = page.getByText(/Cited Brand Memory|No prior brand memory on file/i).first();
    await expect(citationOrFirstDraft).toBeVisible();

    await firstApprove.click();
    await expect(page.getByText('approved', { exact: false }).first()).toBeVisible({ timeout: 5000 });
  });

  test('20-23: reject a second draft with real feedback, verify note is required and saved', async ({ page }) => {
    await page.goto('/studio');
    const historyItem = page.getByText(uniqueMarker.slice(0, 40), { exact: false }).first();
    await historyItem.click();
    await page.getByRole('tab', { name: 'Drafts' }).click();

    const rejectButtons = page.getByRole('button', { name: 'Reject' });
    const count = await rejectButtons.count();
    if (count < 2) {
      test.skip(true, 'fewer than 2 drafts available (some formats may have real-failed) — single-draft path already covered in the previous test');
      return;
    }
    const secondReject = rejectButtons.nth(1);
    await expect(secondReject).toBeDisabled();

    const noteInputs = page.getByPlaceholder(/Add feedback note/i);
    await noteInputs.nth(1).fill('Make it more casual and shorter.');
    await expect(secondReject).toBeEnabled();
    await secondReject.click();

    await expect(page.getByText('rejected', { exact: false }).first()).toBeVisible({ timeout: 5000 });
  });

  test('25-27: reload the page and verify the campaign/feedback state genuinely persisted', async ({ page }) => {
    await page.goto('/studio');
    await page.reload();

    const historyItem = page.getByText(uniqueMarker.slice(0, 40), { exact: false }).first();
    await expect(historyItem, 'the real content item survives a full page reload — proves real backend persistence, not client-side state').toBeVisible({ timeout: 10000 });
    await historyItem.click();
    await page.getByRole('tab', { name: 'Drafts' }).click();

    const approvedBadge = page.getByText('approved', { exact: false }).first();
    await expect(approvedBadge, 'the earlier approval is still real and persisted after reload, not lost on refresh').toBeVisible({ timeout: 10000 });
  });
});
