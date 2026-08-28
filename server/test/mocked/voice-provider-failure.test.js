// ============================================================
// MOCKED INTEGRATION TEST
// Stubs server/src/voice.js's synthesizeVoice() via require.cache
// pre-seeding — no real network call to Microsoft Edge TTS happens here.
// Edge TTS has no configurable endpoint (baked into the msedge-tts npm
// library), so real failure-injection isn't possible without touching
// production code — this mocked test is the honest substitute; see
// external/provider-injection-gaps.test.js for the explicit reasoning.
// ============================================================

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("mocked-voice-failure");

const voicePath = require.resolve("../../src/voice.js");
require.cache[voicePath] = {
  id: voicePath,
  filename: voicePath,
  loaded: true,
  exports: {
    synthesizeVoice: async () => {
      throw new Error("stubbed: Edge TTS provider unavailable");
    },
    listVoices: async () => [],
    DEFAULT_VOICE_ID: "en-US-GuyNeural",
  },
};

const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem } = require("../fixtures/db-fixtures");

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

test("Voice provider failure returns a real 502 with the real error, never a fake success (TC-164, TC-169)", async (t) => {
  const creator = insertCreator(db, { name: "Mocked Voice Failure Creator" });
  const content = insertContentItem(db, creator.id, { raw_text: "Content for voice failure test." });

  await t.test("POST /api/content/:id/voice returns 502 with the stubbed error message", async () => {
    const { status, body } = await api(`/api/content/${content.id}/voice`, {
      method: "POST",
      body: JSON.stringify({ text: "Narration text that will fail to synthesize." }),
    });
    assert.equal(status, 502, "voice generation is a single-item endpoint, not a per-item loop like images — a real failure is a real top-level error status");
    assert.ok(body.error.includes("stubbed"), "the real thrown error message is surfaced");
  });

  await t.test("no audio_assets row was written for the failed generation", () => {
    const rows = db.prepare("SELECT * FROM audio_assets WHERE content_item_id = ?").all(content.id);
    assert.equal(rows.length, 0);
  });
});
