// Real Minds API calls — Parts 13-15 (approve/reject/edit) for text drafts.
// Image/voice/video feedback are covered in their own dedicated files.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");
const { NEURAL_NETWORK_TRANSCRIPT } = require("../fixtures/sample-content");

const { dbPath } = setupTestEnv("api-feedback");
const db = require("../../src/db");
const app = require("../../src/server");

const GENERATE_TIMEOUT = 100_000;

let server;
let baseUrl;
let contentId;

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

test("Feedback loop on real drafts (Parts 13-15)", { timeout: GENERATE_TIMEOUT * 3 }, async (t) => {
  await t.test("setup: real content + three drafts to independently approve/reject/edit", async () => {
    const created = await api("/api/content", {
      method: "POST",
      body: JSON.stringify({ raw_text: NEURAL_NETWORK_TRANSCRIPT, formats: ["x_thread", "linkedin", "shorts_script"] }),
    });
    contentId = created.body.content_item.id;
    const { body } = await api(`/api/content/${contentId}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread", "linkedin", "shorts_script"] }),
    });
    t.diagnostic(`generated ${body.drafts.length} real drafts for feedback testing`);
  }, { timeout: GENERATE_TIMEOUT });

  await t.test("POST /api/drafts/:id/feedback rejects an invalid status", async () => {
    const draft = db.prepare("SELECT * FROM drafts WHERE content_item_id = ? LIMIT 1").get(contentId);
    const { status, body } = await api(`/api/drafts/${draft.id}/feedback`, {
      method: "POST",
      body: JSON.stringify({ status: "not-a-real-status" }),
    });
    assert.equal(status, 400);
    assert.ok(body.error);
  });

  await t.test("TC-097/101/102: approve a draft -> status becomes 'approved', persists after re-open, memory entry written", async () => {
    const draft = db.prepare("SELECT * FROM drafts WHERE content_item_id = ? AND format = 'x_thread'").get(contentId);
    const { status, body } = await api(`/api/drafts/${draft.id}/feedback`, { method: "POST", body: JSON.stringify({ status: "approved" }) });
    assert.equal(status, 200);
    assert.equal(body.status, "approved");

    const Database = require("better-sqlite3");
    const freshDb = new Database(dbPath, { readonly: true });
    const freshRow = freshDb.prepare("SELECT * FROM drafts WHERE id = ?").get(draft.id);
    freshDb.close();
    assert.equal(freshRow.status, "approved", "TC-102: approval survives a fresh DB connection (restart-equivalent)");

    const memoryRow = db.prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'approved_example'").get(draft.id);
    assert.ok(memoryRow, "TC-103: approved asset becomes a citable approved_example memory entry");
  });

  await t.test("TC-104/108/109: reject with a reason -> rejected_example + banned_phrase memory written, row never deleted", async () => {
    const draft = db.prepare("SELECT * FROM drafts WHERE content_item_id = ? AND format = 'linkedin'").get(contentId);
    const { status, body } = await api(`/api/drafts/${draft.id}/feedback`, {
      method: "POST",
      body: JSON.stringify({ status: "rejected", note: "Too formal." }),
    });
    assert.equal(status, 200);
    assert.equal(body.status, "rejected");

    const stillExists = db.prepare("SELECT * FROM drafts WHERE id = ?").get(draft.id);
    assert.ok(stillExists, "TC-109: rejected asset remains in history, not silently deleted");
    assert.equal(stillExists.feedback_note, "Too formal.");

    const rejectedMemory = db.prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'rejected_example'").get(draft.id);
    assert.ok(rejectedMemory);
    const bannedPhraseMemory = db.prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'banned_phrase'").get(draft.id);
    assert.ok(bannedPhraseMemory, "TC-108: rejection note becomes a domain-specific banned_phrase memory entry");
    assert.equal(bannedPhraseMemory.content, "Too formal.");
  });

  await t.test("TC-110-113: edit-with-note -> feedback and note persist, new memory entry created, old memory untouched", async () => {
    const draft = db.prepare("SELECT * FROM drafts WHERE content_item_id = ? AND format = 'shorts_script'").get(contentId);
    const preEditMemoryCount = db.prepare("SELECT COUNT(*) AS c FROM memory_entries").get().c;

    const { status, body } = await api(`/api/drafts/${draft.id}/feedback`, {
      method: "POST",
      body: JSON.stringify({ status: "edited", note: "Use shorter sentences." }),
    });
    assert.equal(status, 200);
    assert.equal(body.status, "edited");
    assert.equal(body.feedback_note, "Use shorter sentences.", "TC-112/113: feedback note persists on the row");

    const postEditMemoryCount = db.prepare("SELECT COUNT(*) AS c FROM memory_entries").get().c;
    assert.equal(postEditMemoryCount, preEditMemoryCount + 1, "TC-114: exactly one new memory entry created, nothing else touched");

    const toneMemory = db.prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'tone'").get(draft.id);
    assert.ok(toneMemory && toneMemory.content === "Use shorter sentences.");
  });

  await t.test("TC-115: all prior memory entries (approved/rejected/banned_phrase) remain queryable after the edit", () => {
    const rows = db.prepare("SELECT category FROM memory_entries ORDER BY created_at ASC").all();
    const categories = rows.map((r) => r.category);
    assert.ok(categories.includes("approved_example"));
    assert.ok(categories.includes("rejected_example"));
    assert.ok(categories.includes("banned_phrase"));
    assert.ok(categories.includes("tone"));
  });

  await t.test("POST /api/drafts/:id/feedback 404s for an unknown draft id", async () => {
    const { status } = await api("/api/drafts/does-not-exist/feedback", { method: "POST", body: JSON.stringify({ status: "approved" }) });
    assert.equal(status, 404);
  });
});
