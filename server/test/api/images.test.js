// Real Pollinations.ai calls — Part 9 (TC-062-071).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");
const { NEURAL_NETWORK_TRANSCRIPT } = require("../fixtures/sample-content");

const { dbPath } = setupTestEnv("api-images");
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

test("Real image generation via Pollinations.ai (Part 9)", { timeout: 60_000 }, async (t) => {
  await t.test("setup: real content item + one visual memory entry", async () => {
    const created = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: NEURAL_NETWORK_TRANSCRIPT, formats: [] }) });
    contentId = created.body.content_item.id;
    creatorId = created.body.content_item.creator_id;
    insertMemoryEntry(db, creatorId, { category: "visual_style", content: "Clean, minimal, flat illustration style", modality: "visual" });
  });

  let imageId;

  await t.test("TC-062: POST /api/content/:id/images generates a real image", async () => {
    const { status, body } = await api(`/api/content/${contentId}/images`, {
      method: "POST",
      body: JSON.stringify({ platforms: ["instagram"] }),
    });
    assert.equal(status, 200);
    const image = body.images[0];
    assert.ok(!image.error);
    assert.ok(image.id);
    imageId = image.id;
  });

  await t.test("TC-063/064/065: generated image is persisted, associated with the source content, has a real asset id", () => {
    const row = db.prepare("SELECT * FROM image_assets WHERE id = ?").get(imageId);
    assert.ok(row);
    assert.equal(row.content_item_id, contentId);
  });

  await t.test("TC-066: image metadata (aspect ratio, provider, cost) is stored and real", () => {
    const row = db.prepare("SELECT * FROM image_assets WHERE id = ?").get(imageId);
    assert.ok(row.aspect_ratio);
    assert.equal(row.provider, "pollinations/flux");
    assert.equal(row.cost_usd, 0, "free-tier provider, real $0 cost, not omitted");
  });

  await t.test("TC-067: the generated file is a real, valid JPEG servable over HTTP (frontend can display it)", async () => {
    const row = db.prepare("SELECT * FROM image_assets WHERE id = ?").get(imageId);
    const res = await fetch(baseUrl + row.image_url);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /image\//);
    const buffer = Buffer.from(await res.arrayBuffer());
    assert.ok(buffer.length > 1000, "real image bytes, not an empty/placeholder file");
    assert.equal(buffer[0], 0xff, "valid JPEG magic byte");
    assert.equal(buffer[1], 0xd8);
  });

  await t.test("TC-070/071: visual memory is used and cited in the generation's provenance", () => {
    const row = db.prepare("SELECT * FROM image_assets WHERE id = ?").get(imageId);
    const citations = JSON.parse(row.memory_citations);
    assert.ok(citations.some((c) => c.category === "visual_style"), "the seeded visual_style memory is cited");
  });

  await t.test("TC-068/069: regeneration creates a new, distinct image asset (versioning via new rows)", async () => {
    const { body } = await api(`/api/content/${contentId}/images`, { method: "POST", body: JSON.stringify({ platforms: ["instagram"] }) });
    const newImage = body.images[0];
    assert.notEqual(newImage.id, imageId, "a genuinely new row, not an overwrite of the original");
    const all = db.prepare("SELECT * FROM image_assets WHERE content_item_id = ?").all(contentId);
    assert.equal(all.length, 2, "both versions persist");
  });

  await t.test("approve/reject/edit feedback writes real memory entries (Part 13-15 for images)", async () => {
    const images = db.prepare("SELECT * FROM image_assets WHERE content_item_id = ?").all(contentId);
    const { status, body } = await api(`/api/images/${images[0].id}/feedback`, { method: "POST", body: JSON.stringify({ status: "approved" }) });
    assert.equal(status, 200);
    assert.equal(body.status, "approved");
    const memory = db.prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'approved_example' AND modality = 'visual'").get(images[0].id);
    assert.ok(memory);

    const { body: rejectBody } = await api(`/api/images/${images[1].id}/feedback`, {
      method: "POST",
      body: JSON.stringify({ status: "rejected", note: "Too busy, use flat colors." }),
    });
    assert.equal(rejectBody.status, "rejected");
    const styleMemory = db.prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'visual_style'").get(images[1].id);
    assert.ok(styleMemory && styleMemory.content === "Too busy, use flat colors.");
  });

  await t.test("POST /api/content/:id/images 404s for an unknown content id", async () => {
    const { status } = await api("/api/content/does-not-exist/images", { method: "POST", body: JSON.stringify({}) });
    assert.equal(status, 404);
  });
});
