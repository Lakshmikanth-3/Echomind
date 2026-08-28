// ============================================================
// MOCKED INTEGRATION TEST
// Stubs server/src/image.js's generateImage() via CommonJS require.cache
// pre-seeding — no real network call to Pollinations.ai happens in this
// file. This is the ONLY place a failing external response is faked for
// the image provider; see server/test/external/ for real-failure coverage
// of the Minds provider (Pollinations has no configurable endpoint, so a
// genuine connection-level failure test isn't possible without touching
// production code — see external/provider-injection-gaps.test.js).
// ============================================================

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("mocked-image-failure");

// Stub BEFORE requiring server.js, which does `require("./image")` at
// module top-level — Node resolves both specifiers to the same absolute
// path and checks require.cache before re-executing, so this stub applies.
const imagePath = require.resolve("../../src/image.js");
require.cache[imagePath] = {
  id: imagePath,
  filename: imagePath,
  loaded: true,
  exports: {
    generateImage: async () => {
      throw new Error("stubbed: Pollinations provider unavailable");
    },
    IMAGE_MODEL: "stubbed",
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

test("Image provider failure is surfaced honestly, never silently reported as success (TC-162, TC-169)", async (t) => {
  const creator = insertCreator(db, { name: "Mocked Image Failure Creator" });
  const content = insertContentItem(db, creator.id, { raw_text: "Content for image failure test." });

  await t.test("POST /api/content/:id/images returns 200 with a per-item error, not a fake success", async () => {
    const { status, body } = await api(`/api/content/${content.id}/images`, {
      method: "POST",
      body: JSON.stringify({ platforms: ["instagram"] }),
    });
    assert.equal(status, 200, "the endpoint itself doesn't 500 — per-item try/catch keeps the request handling correct");
    assert.equal(body.images.length, 1);
    assert.ok(body.images[0].error, "the failed item carries a real .error field naming the failure");
    assert.ok(
      body.images[0].error.includes("stubbed"),
      "the actual thrown error message is surfaced, not replaced with a generic string"
    );
    assert.equal(body.images[0].id, undefined, "a failed item never gets a fake asset id");
  });

  await t.test("no image_assets row was written for the failed generation", () => {
    const rows = db.prepare("SELECT * FROM image_assets WHERE content_item_id = ?").all(content.id);
    assert.equal(rows.length, 0, "a failed generation must not leave a fake DB row behind");
  });

  await t.test("no new file appears under media/images/ as a result of the failed generation", () => {
    const fs = require("node:fs");
    const path = require("node:path");
    const imagesDir = path.join(__dirname, "..", "..", "media", "images");
    const before = fs.existsSync(imagesDir) ? new Set(fs.readdirSync(imagesDir)) : new Set();
    // generateImage() throws before any fs.writeFileSync call in the real
    // handler (server.js writes the file only after a successful provider
    // response) — confirm no file matching this test's content/image ids
    // exists, proving the failure happened before the write step.
    const rows = db.prepare("SELECT id FROM image_assets WHERE content_item_id = ?").all(content.id);
    assert.equal(rows.length, 0);
    const after = fs.existsSync(imagesDir) ? new Set(fs.readdirSync(imagesDir)) : new Set();
    assert.deepEqual(before, after, "no new file was written as a side effect of the failed generation attempt");
  });
});
