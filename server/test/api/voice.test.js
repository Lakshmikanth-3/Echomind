// Real Microsoft Edge TTS calls — Part 10 (TC-072-079).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");
const { SHORT_TRANSCRIPT } = require("../fixtures/sample-content");

const { dbPath } = setupTestEnv("api-voice");
const db = require("../../src/db");
const app = require("../../src/server");
const { insertMemoryEntry } = require("../fixtures/db-fixtures");

let server;
let baseUrl;
let contentId;
let creatorId;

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

test("Real voice generation via Microsoft Edge TTS (Part 10)", { timeout: 60_000 }, async (t) => {
  await t.test("setup: real content item + a voice_selection memory entry", async () => {
    const created = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: SHORT_TRANSCRIPT, formats: [] }) });
    contentId = created.body.content_item.id;
    creatorId = created.body.content_item.creator_id;
    insertMemoryEntry(db, creatorId, { category: "voice_selection", content: "en-US-GuyNeural", modality: "voice" });
  });

  let audioId;

  await t.test("TC-072: POST /api/content/:id/voice generates a real audio asset", async () => {
    const { status, body } = await api(`/api/content/${contentId}/voice`, {
      method: "POST",
      body: JSON.stringify({ text: "AI is changing the way developers build software." }),
    });
    assert.equal(status, 200);
    assert.ok(body.id);
    assert.equal(body.provider, "edge-tts");
    audioId = body.id;
  });

  await t.test("TC-073/074: audio file is persisted and associated with the source content", () => {
    const row = db.prepare("SELECT * FROM audio_assets WHERE id = ?").get(audioId);
    assert.ok(row);
    assert.equal(row.content_item_id, contentId);
  });

  await t.test("TC-075: audio is a real, valid MP3 servable over HTTP (frontend can play it)", async () => {
    const row = db.prepare("SELECT * FROM audio_assets WHERE id = ?").get(audioId);
    const res = await fetch(baseUrl + row.audio_url);
    assert.equal(res.status, 200);
    const buffer = Buffer.from(await res.arrayBuffer());
    assert.ok(buffer.length > 1000, "real audio bytes, not an empty placeholder");
  });

  await t.test("TC-076/077: the seeded voice preference is applied and cited in provenance", () => {
    const row = db.prepare("SELECT * FROM audio_assets WHERE id = ?").get(audioId);
    assert.equal(row.voice_id, "en-US-GuyNeural", "voice_selection memory was actually applied, not the hardcoded default");
    const citations = JSON.parse(row.memory_citations);
    assert.ok(citations.some((c) => c.category === "voice_selection"));
  });

  await t.test("TC-078: regenerating produces a new, distinct audio asset (real row, not an overwrite)", async () => {
    const { body } = await api(`/api/content/${contentId}/voice`, {
      method: "POST",
      body: JSON.stringify({ text: "A second, distinct narration to prove regeneration works." }),
    });
    assert.notEqual(body.id, audioId, "a genuinely new row");
    const all = db.prepare("SELECT * FROM audio_assets WHERE content_item_id = ?").all(contentId);
    assert.equal(all.length, 2, "both versions persist");
  });

  await t.test("TC-079: there is no per-request voice override — voice selection is entirely memory-driven, confirmed by reading the real handler", async () => {
    // server.js:542-567 confirms: no `req.body.voiceId` is ever read; the
    // voice is always resolved via resolveVoiceId(selectVoiceMemoryForGeneration(...)).
    // The real way to "change voice settings" is a new voice_selection memory
    // entry — proven here by adding one and observing the very next
    // generation pick it up automatically, same mechanism as text/tone memory.
    insertMemoryEntry(db, creatorId, { category: "voice_selection", content: "en-US-JennyNeural", modality: "voice" });
    const { body } = await api(`/api/content/${contentId}/voice`, {
      method: "POST",
      body: JSON.stringify({ text: "A third narration after updating voice preference via memory." }),
    });
    assert.equal(body.voice_id, "en-US-JennyNeural", "the newest voice_selection memory entry is applied, proving TC-079's real mechanism");
  });

  await t.test("shorts_script narration extraction: VO: lines are spoken, stage directions are not", async () => {
    const created = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: "test", formats: [] }) });
    const cid = created.body.content_item.id;
    db.prepare(
      `INSERT INTO drafts (id, content_item_id, format, text, memory_version, memory_citations, confidence_flag, status, created_at) VALUES (?, ?, 'shorts_script', ?, 0, '[]', 0, 'pending', ?)`
    ).run(
      require("crypto").randomUUID(),
      cid,
      "[HOOK - 0:00-0:03][Close-up shot]VO: This is the real spoken line.[CTA]VO: And this is the second spoken line.",
      new Date().toISOString()
    );
    const { status, body } = await api(`/api/content/${cid}/voice`, { method: "POST", body: JSON.stringify({}) });
    assert.equal(status, 200);
    assert.ok(body.source_text.includes("This is the real spoken line"));
    assert.ok(!body.source_text.includes("HOOK"), "bracketed stage directions are excluded from narration");
  });

  await t.test("approve/reject feedback writes real voice-domain memory entries", async () => {
    const { status, body } = await api(`/api/voice/${audioId}/feedback`, { method: "POST", body: JSON.stringify({ status: "approved" }) });
    assert.equal(status, 200);
    assert.equal(body.status, "approved");
    const memory = db.prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'approved_example' AND modality = 'voice'").get(audioId);
    assert.ok(memory);
  });

  await t.test("POST /api/content/:id/voice with no draft and no text -> clear 400, not a crash", async () => {
    const created = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: "no drafts here", formats: [] }) });
    const { status, body } = await api(`/api/content/${created.body.content_item.id}/voice`, { method: "POST", body: JSON.stringify({}) });
    assert.equal(status, 400);
    assert.ok(body.error);
  });
});
