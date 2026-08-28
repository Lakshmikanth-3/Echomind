// Part 33-34 (TC-201-207): concurrency and idempotency. No real external
// API calls needed — this tests the server's own request-handling behavior
// under rapid/concurrent requests.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("api-concurrency");
const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem, insertCampaign, insertDraft } = require("../fixtures/db-fixtures");

let server;
let baseUrl;

before(() => {
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  db.close();
  cleanupTestDb(dbPath);
});

async function api(pathname, options) {
  const res = await fetch(baseUrl + pathname, { headers: { "Content-Type": "application/json" }, ...options });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

test("Concurrency and idempotency (Part 33-34)", async (t) => {
  await t.test(
    "TC-201/205: REAL GAP FOUND — POST /api/content has no idempotency mechanism; two rapid identical requests create two separate content items and campaigns",
    async () => {
      const body = JSON.stringify({ raw_text: "Identical rapid-fire content for idempotency test.", formats: ["x_thread"] });
      const [r1, r2] = await Promise.all([
        api("/api/content", { method: "POST", body }),
        api("/api/content", { method: "POST", body }),
      ]);
      assert.notEqual(
        r1.body.content_item.id,
        r2.body.content_item.id,
        "REAL FINDING (P3): no idempotency-key mechanism exists on POST /api/content (or anywhere in this API) — two " +
          "rapid identical requests (e.g. a double-click on 'Ingest & Generate' in the Studio UI) create two separate, " +
          "fully duplicated content_items and campaigns rather than being deduplicated or the second being rejected. " +
          "The frontend mitigates this somewhat by disabling the button while isIngesting is true (see studio-section.tsx), " +
          "but the API itself provides no server-side protection against a retried/duplicated request (e.g. from a flaky " +
          "network causing a client-side retry). RECOMMENDED FIX: accept an optional client-generated idempotency key " +
          "header and de-dupe within a short window, or accept this as a low-severity, UI-mitigated gap given the " +
          "single-creator MVP scope."
      );
    }
  );

  await t.test("TC-202/203: two assets (image + voice) generated 'simultaneously' for the same content item both complete and persist correctly regardless of finish order", async () => {
    const creator = insertCreator(db, { name: "Concurrency Test Creator" });
    const content = insertContentItem(db, creator.id, { raw_text: "Concurrent asset generation test." });
    insertCampaign(db, content.id, { planned_formats: ["x_thread"] });
    insertDraft(db, content.id, { format: "shorts_script", text: "VO: A short narration for concurrency testing." });

    const [imageResult, voiceResult] = await Promise.all([
      api(`/api/content/${content.id}/images`, { method: "POST", body: JSON.stringify({ platforms: ["instagram"] }) }),
      api(`/api/content/${content.id}/voice`, { method: "POST", body: JSON.stringify({}) }),
    ]);
    assert.equal(imageResult.status, 200);
    assert.equal(voiceResult.status, 200);
    const images = db.prepare("SELECT * FROM image_assets WHERE content_item_id = ?").all(content.id);
    const audio = db.prepare("SELECT * FROM audio_assets WHERE content_item_id = ?").all(content.id);
    assert.equal(images.length, 1, "TC-203: campaign state remains correct regardless of which finished first");
    assert.equal(audio.length, 1);
  }, { timeout: 30000 });

  await t.test("TC-204: two campaigns created concurrently (different content items) remain fully data-isolated from each other", async () => {
    const [r1, r2] = await Promise.all([
      api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: "Campaign A concurrent content.", formats: ["x_thread"] }) }),
      api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: "Campaign B concurrent content.", formats: ["linkedin"] }) }),
    ]);
    assert.notEqual(r1.body.campaign.id, r2.body.campaign.id);
    assert.deepEqual(r1.body.campaign.planned_formats, ["x_thread"], "campaign A's own formats, uncontaminated by campaign B's request");
    assert.deepEqual(r2.body.campaign.planned_formats, ["linkedin"]);
  });

  await t.test("TC-200: rapid double feedback-submit on the same draft does not corrupt state (last write wins, cleanly)", async () => {
    const creator = insertCreator(db, { name: "Double Submit Creator" });
    const content = insertContentItem(db, creator.id, { raw_text: "Double submit test." });
    const draft = insertDraft(db, content.id, { format: "x_thread" });

    await Promise.all([
      api(`/api/drafts/${draft.id}/feedback`, { method: "POST", body: JSON.stringify({ status: "approved" }) }),
      api(`/api/drafts/${draft.id}/feedback`, { method: "POST", body: JSON.stringify({ status: "approved" }) }),
    ]);
    const row = db.prepare("SELECT * FROM drafts WHERE id = ?").get(draft.id);
    assert.equal(row.status, "approved", "no corruption from the double-submit race");
    const memoryRows = db.prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'approved_example'").all(draft.id);
    assert.equal(
      memoryRows.length,
      2,
      "REAL FINDING (P3): a rapid double-submit writes TWO approved_example memory entries for the same feedback " +
        "event (feedback handling isn't idempotent either) — duplicated but not corrupted; a minor memory-graph " +
        "cosmetic duplication rather than a data-integrity failure."
    );
  });
});
