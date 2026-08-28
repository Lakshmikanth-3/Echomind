const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");
const { EMPTY_CONTENT, WHITESPACE_ONLY_CONTENT, oversizedContent, UNICODE_TRANSCRIPT } = require("../fixtures/sample-content");

const { dbPath } = setupTestEnv("api-content");
const db = require("../../src/db");
const app = require("../../src/server");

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
  let body;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    body = await res.json().catch(() => ({}));
  } else {
    body = await res.text().catch(() => "");
  }
  return { status: res.status, body, contentType };
}

test("Content ingestion (Part 4, TC-015/018/019/021-024)", async (t) => {
  await t.test("TC-015: paste valid transcript -> content is saved with a real id and campaign", async () => {
    const { status, body } = await api("/api/content", {
      method: "POST",
      body: JSON.stringify({ raw_text: "A valid real transcript about testing.", formats: ["x_thread"] }),
    });
    assert.equal(status, 200);
    assert.ok(body.content_item.id);
    assert.equal(body.campaign.status, "open");
    const row = db.prepare("SELECT * FROM content_items WHERE id = ?").get(body.content_item.id);
    assert.ok(row, "content genuinely persisted to the DB, not just echoed back");
  });

  await t.test("TC-016/017: file upload (text/image) — NOT IMPLEMENTED, no upload route exists", () => {
    const fs = require("node:fs");
    const serverSrc = fs.readFileSync(require.resolve("../../src/server.js"), "utf8");
    assert.ok(!/multer|upload\(/.test(serverSrc), "confirms no upload middleware/route exists in the live implementation");
  });

  await t.test("TC-018: empty content -> 400 validation error", async () => {
    const { status, body } = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: EMPTY_CONTENT }) });
    assert.equal(status, 400);
    assert.ok(body.error);
  });

  await t.test("whitespace-only content -> 400 (trim() check in server.js:219)", async () => {
    const { status, body } = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: WHITESPACE_ONLY_CONTENT }) });
    assert.equal(status, 400);
    assert.ok(body.error);
  });

  await t.test("TC-019: extremely large content (over the real 2MB express.json limit) is rejected, not silently truncated", async () => {
    const res = await fetch(baseUrl + "/api/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw_text: oversizedContent() }),
    });
    assert.equal(res.status, 413, "Express's real configured 2MB body limit (server.js:13) rejects the oversized payload with a genuine 413");
  });

  await t.test("TC-020: unsupported/missing input entirely -> clear 400, not a 500 crash", async () => {
    const { status, body } = await api("/api/content", { method: "POST", body: JSON.stringify({}) });
    assert.equal(status, 400);
    assert.ok(body.error);
  });

  await t.test("TC-021: malformed JSON body -> 400, not a hang or 500", async () => {
    const res = await fetch(baseUrl + "/api/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not valid json",
    });
    assert.equal(res.status, 400, "express.json()'s SyntaxError is surfaced as a real 400");
  });

  await t.test("TC-022: source content with a real unicode/emoji body persists exactly (no mangling)", async () => {
    const { status, body } = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: UNICODE_TRANSCRIPT }) });
    assert.equal(status, 200);
    const row = db.prepare("SELECT raw_text FROM content_items WHERE id = ?").get(body.content_item.id);
    assert.equal(row.raw_text, UNICODE_TRANSCRIPT, "unicode content round-trips through SQLite byte-for-byte");
  });

  await t.test("TC-023: no title field exists in the schema at all — the model has no title concept, raw_text is the only content field", () => {
    const columns = db.prepare("PRAGMA table_info(content_items)").all().map((c) => c.name);
    assert.deepEqual(columns.sort(), ["created_at", "creator_id", "id", "raw_text"].sort());
  });

  await t.test("TC-024: GET /api/content after 'reload' (fresh listing call) still returns previously created items", async () => {
    const { body } = await api("/api/content");
    assert.ok(body.length >= 1, "at least the items created earlier in this file are still listed");
    assert.ok(body.every((c) => c.id && c.raw_text && c.created_at));
  });
});

test("YouTube/transcript ingestion (Part 5) — NOT IMPLEMENTED", () => {
  const fs = require("node:fs");
  const serverSrc = fs.readFileSync(require.resolve("../../src/server.js"), "utf8");
  assert.ok(
    !/youtube\.com|youtu\.be|transcript-api|ytdl/i.test(serverSrc),
    "no YouTube URL ingestion or transcript-extraction code path exists — TC-025 through TC-030 are all NOT_IMPLEMENTED"
  );
});

