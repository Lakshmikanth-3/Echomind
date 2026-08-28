// Real Minds API calls — Voice Consistency Score endpoint.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");
const { AI_AGENTS_TRANSCRIPT } = require("../fixtures/sample-content");

const { dbPath } = setupTestEnv("api-score");
const db = require("../../src/db");
const app = require("../../src/server");

const GENERATE_TIMEOUT = 100_000;
const SCORE_TIMEOUT = 60_000;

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

test("Voice consistency score is a real Minds-computed value, never fabricated", { timeout: GENERATE_TIMEOUT + SCORE_TIMEOUT + 10000 }, async (t) => {
  await t.test("setup: real content + generation", async () => {
    const created = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: AI_AGENTS_TRANSCRIPT, formats: ["x_thread"] }) });
    contentId = created.body.content_item.id;
    await api(`/api/content/${contentId}/generate`, { method: "POST", body: JSON.stringify({ formats: ["x_thread"] }) });
  }, { timeout: GENERATE_TIMEOUT });

  await t.test("score with zero approved examples yet returns null/basis-0, not a fabricated number", async () => {
    const { status, body } = await api(`/api/content/${contentId}/score?format=x_thread`);
    assert.equal(status, 200);
    assert.equal(body.basis, 0, "zero approved examples on file for this format");
    assert.equal(body.score, null, "score is honestly null when there's nothing to compare against, never a made-up number");
  });

  await t.test("GET /api/content/:id/score 404s when no draft exists for a format", async () => {
    const { status, body } = await api(`/api/content/${contentId}/score?format=instagram`);
    assert.equal(status, 404);
    assert.ok(body.error);
  });

  await t.test("after approving a draft, real Minds-computed score is returned with basis >= 1", async () => {
    const draft = db.prepare("SELECT * FROM drafts WHERE content_item_id = ?").get(contentId);
    await api(`/api/drafts/${draft.id}/feedback`, { method: "POST", body: JSON.stringify({ status: "approved" }) });

    const { status, body } = await api(`/api/content/${contentId}/score?format=x_thread`);
    assert.equal(status, 200);
    assert.ok(body.basis >= 1);
    assert.ok(typeof body.score === "number" && body.score >= 0 && body.score <= 100, "real Minds-returned numeric score in a valid 0-100 range");
  }, { timeout: SCORE_TIMEOUT });
});
