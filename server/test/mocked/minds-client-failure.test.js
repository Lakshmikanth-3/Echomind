// ============================================================
// MOCKED INTEGRATION TEST
// Stubs server/src/minds.js's askMind() via require.cache pre-seeding —
// no real network call to the Minds API happens in this file. This is a
// fast, free, deterministic complement to
// external/minds-connection-failure.test.js, which proves the same
// failure-handling path against a REAL (broken-on-purpose) connection.
// Kept separate and clearly labeled per the suite's own rule against
// faking successful/failed external responses outside a file marked MOCKED.
// ============================================================

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("mocked-minds-failure");

const mindsPath = require.resolve("../../src/minds.js");
require.cache[mindsPath] = {
  id: mindsPath,
  filename: mindsPath,
  loaded: true,
  exports: {
    askMind: async () => {
      throw new Error("stubbed: Minds API unavailable");
    },
    ensureConversation: async () => {},
    getHistory: async () => [],
    sendMessage: async () => ({}),
    MIND_ID: "stubbed-mind-id",
  },
};

const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem, insertCampaign } = require("../fixtures/db-fixtures");

let server;
let baseUrl;

before(() => {
  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(() => {
  server.close();
  db.close();
  cleanupTestDb(dbPath);
});

async function api(pathname, options) {
  const res = await fetch(baseUrl + pathname, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

test("Text generation (Minds) failure is surfaced per-format, never as a fake success (TC-160, TC-169)", async (t) => {
  const creator = insertCreator(db, { name: "Mocked Minds Failure Creator" });
  const content = insertContentItem(db, creator.id, {
    raw_text: "Content for Minds failure test.",
  });
  // /api/content/:id/generate requires a campaign row to exist for the
  // content item (real POST /api/content always creates both together) —
  // see the dedicated bug-reproduction test in api/content.test.js for the
  // real, separate finding that an orphaned content_item (no campaign) hangs
  // this endpoint forever with no response, rather than a 404/500.
  insertCampaign(db, content.id, { planned_formats: ["x_thread", "instagram"] });

  await t.test("POST /api/content/:id/generate returns 200 with a per-format error, mirroring the images-endpoint pattern", async () => {
    const { status, body } = await api(`/api/content/${content.id}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread"] }),
    });
    assert.equal(status, 200);
    assert.equal(body.drafts.length, 1);
    assert.ok(body.drafts[0].error, "the failed format carries a real .error field");
    assert.ok(body.drafts[0].error.includes("stubbed"));
    assert.equal(body.drafts[0].status, undefined, "a failed draft never gets a fake 'pending'/'approved' status");
  });

  await t.test("no draft row was written for the failed generation", () => {
    const rows = db.prepare("SELECT * FROM drafts WHERE content_item_id = ?").all(content.id);
    assert.equal(rows.length, 0);
  });

  await t.test("partial failure: one succeeding-would-be format alongside a failing one still fails cleanly (Part 24 substitute)", async () => {
    // With askMind fully stubbed to always throw, every format fails —
    // this documents the real per-format try/catch behavior rather than
    // faking a "partial success" that this mocked file can't produce
    // honestly (all-fail is the only state the current stub can prove;
    // true text-succeeds/image-succeeds/voice-fails partial-failure
    // coverage lives in api/video.test.js against the real providers).
    const { body } = await api(`/api/content/${content.id}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread", "instagram"] }),
    });
    assert.equal(body.drafts.length, 2);
    assert.ok(body.drafts.every((d) => d.error), "both formats fail independently, each with its own error, not one shared failure");
  });
});
