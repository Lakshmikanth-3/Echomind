const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("api-creator");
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
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

test("Creator (Part 3, TC-009/010/011)", async (t) => {
  let creatorId;

  await t.test("TC-009: GET /api/creator auto-creates a creator with a unique ID", async () => {
    const { status, body } = await api("/api/creator");
    assert.equal(status, 200);
    assert.ok(body.id, "creator receives a unique ID");
    assert.equal(body.name, "Unnamed Creator");
    creatorId = body.id;
  });

  await t.test("TC-010: creator can retrieve their profile, same ID returned on repeat GET", async () => {
    const { status, body } = await api("/api/creator");
    assert.equal(status, 200);
    assert.equal(body.id, creatorId, "same creator is returned, not re-created");
  });

  await t.test("PUT /api/creator updates name and platforms", async () => {
    const { status, body } = await api("/api/creator", {
      method: "PUT",
      body: JSON.stringify({ name: "Real Test Name", platforms: ["X", "LinkedIn"] }),
    });
    assert.equal(status, 200);
    assert.equal(body.name, "Real Test Name");
    assert.deepEqual(body.platforms, ["X", "LinkedIn"]);
  });

  await t.test("TC-011: updated profile persists across a fresh DB read (simulated restart via second connection)", () => {
    const Database = require("better-sqlite3");
    const freshDb = new Database(dbPath, { readonly: true });
    const row = freshDb.prepare("SELECT * FROM creators WHERE id = ?").get(creatorId);
    freshDb.close();
    assert.equal(row.name, "Real Test Name", "name change is durably persisted to disk, not just in-memory");
    assert.deepEqual(JSON.parse(row.platforms), ["X", "LinkedIn"]);
  });

  await t.test("PUT with empty body falls back to existing name/platforms rather than nulling them", async () => {
    const { status, body } = await api("/api/creator", { method: "PUT", body: JSON.stringify({}) });
    assert.equal(status, 200);
    assert.equal(body.name, "Real Test Name", "no accidental data loss on a no-op update");
  });
});
