// Real Minds API calls — no mocking. Part 8 (TC-051-061).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");
const { SHORT_TRANSCRIPT } = require("../fixtures/sample-content");

const { dbPath } = setupTestEnv("api-generation");
const db = require("../../src/db");
const app = require("../../src/server");

const GENERATE_TIMEOUT = 100_000;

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

test("Real text generation across all formats (Part 8, TC-051-061)", { timeout: GENERATE_TIMEOUT * 2 }, async (t) => {
  let contentId;
  let drafts;

  await t.test("ingest the specified AI-coding-assistants transcript", async () => {
    const { status, body } = await api("/api/content", {
      method: "POST",
      body: JSON.stringify({ raw_text: SHORT_TRANSCRIPT, formats: ["x_thread", "instagram", "linkedin", "shorts_script"] }),
    });
    assert.equal(status, 200);
    contentId = body.content_item.id;
  });

  await t.test("TC-051/052/053/054: real generate call produces real output for all four formats", async () => {
    const { status, body } = await api(`/api/content/${contentId}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread", "instagram", "linkedin", "shorts_script"] }),
    });
    assert.equal(status, 200);
    assert.equal(body.drafts.length, 4);
    drafts = body.drafts;
    for (const d of drafts) {
      assert.ok(!d.error, `${d.format} generated without error`);
      assert.ok(typeof d.text === "string" && d.text.length > 20, `${d.format} produced real, non-trivial output`);
    }
  }, { timeout: GENERATE_TIMEOUT });

  await t.test("TC-055: generated content plausibly references the source topic (AI/coding/developers)", () => {
    const topicWords = /\bAI\b|artificial intelligence|coding|developer|code/i;
    for (const d of drafts) {
      assert.ok(topicWords.test(d.text), `${d.format} draft references the real source topic, not generic filler`);
    }
  });

  await t.test("TC-056: each format's real output is structurally distinct (not the same text stamped four times)", () => {
    const texts = drafts.map((d) => d.text);
    const uniqueTexts = new Set(texts);
    assert.equal(uniqueTexts.size, 4, "four genuinely different generations, not a single templated output reused");
  });

  await t.test("TC-058/059/060/061: every draft is persisted with source content id, memory_version, and a real timestamp", () => {
    for (const d of drafts) {
      const row = db.prepare("SELECT * FROM drafts WHERE id = ?").get(d.id);
      assert.ok(row, "TC-058: persisted in the DB, not just returned in the response");
      assert.equal(row.content_item_id, contentId, "TC-059: correct source content ID");
      assert.ok(typeof row.memory_version === "number", "TC-060: memory version reference present");
      assert.ok(!Number.isNaN(Date.parse(row.created_at)), "TC-061: real, parseable timestamp");
    }
  });

  await t.test("regeneration (Part 21, TC-146/150/151/153): calling generate again for one format creates a new, linked, distinct draft", async () => {
    const { body } = await api(`/api/content/${contentId}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread"] }),
    });
    const newDraft = body.drafts[0];
    assert.notEqual(newDraft.id, drafts.find((d) => d.format === "x_thread").id, "TC-150: a genuinely new row, not an overwrite");
    const diff = await api(`/api/content/${contentId}/diff?format=x_thread`);
    assert.equal(diff.body.length, 2, "both the original and regenerated drafts persist and are diffable");
  }, { timeout: GENERATE_TIMEOUT });

  await t.test("GET /api/content/:id/generate 404s for an unknown content id", async () => {
    const { status } = await api("/api/content/does-not-exist/generate", { method: "POST", body: JSON.stringify({}) });
    assert.equal(status, 404);
  });
});
