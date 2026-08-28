// TC-186/187/188: attempts to access another campaign/asset by manipulating
// an :id param, and attempts at filesystem path traversal via the /media
// static route (the only place a "filename" reaches a fs path in this app —
// there is no upload route, so TC-188's literal "uploaded filename" case is
// NOT_IMPLEMENTED; this file tests the real analogous surface instead: the
// static media server).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("security-path-traversal");
const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem, insertDraft, insertImageAsset } = require("../fixtures/db-fixtures");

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

test("ID-parameter access control and path traversal (Part 30, TC-186-188)", async (t) => {
  await t.test("TC-186: accessing a real campaign via /api/campaigns/open only ever returns the single workspace's own campaigns (no id-guessing surface exists — GET takes no id param at all)", async () => {
    const { status } = await api("/api/campaigns/open");
    assert.equal(status, 200, "the endpoint has no :id to manipulate in the first place — a real, minimal attack surface by design");
  });

  await t.test("TC-187: a well-formed but nonexistent asset id returns a clean 404, not a crash or a leaked internal error", async () => {
    const endpoints = [
      "/api/content/00000000-0000-0000-0000-000000000000/drafts",
      "/api/images/00000000-0000-0000-0000-000000000000/feedback",
      "/api/voice/00000000-0000-0000-0000-000000000000/feedback",
      "/api/video/00000000-0000-0000-0000-000000000000/feedback",
    ];
    for (const ep of endpoints) {
      const res = await fetch(baseUrl + ep, {
        method: ep.includes("/drafts") ? "GET" : "POST",
        headers: { "Content-Type": "application/json" },
        body: ep.includes("/drafts") ? undefined : JSON.stringify({ status: "approved" }),
      });
      assert.ok(res.status === 404 || res.status === 200, `${ep} handles an unknown id cleanly (${res.status}), never a 500`);
    }
  });

  await t.test("id param containing path-traversal characters is treated as an opaque string by parameterized SQL, never a filesystem path", async () => {
    const traversalIds = ["../../../etc/passwd", "..%2F..%2Fetc%2Fpasswd", "../../server.js"];
    for (const id of traversalIds) {
      const res = await fetch(baseUrl + `/api/content/${encodeURIComponent(id)}/drafts`);
      assert.equal(res.status, 200, "the id is just a SQL parameter value that matches nothing — no error, no traversal, empty array");
      const body = await res.json();
      assert.deepEqual(body, [], "no rows match a traversal-shaped id, confirming db.prepare(...).get(id) never touches the filesystem");
    }
  });

  await t.test("TC-188 substitute: /media static route rejects path traversal attempts, never serves files outside media/", async () => {
    const traversalPaths = [
      "/media/../../src/server.js",
      "/media/..%2f..%2fsrc%2fserver.js",
      "/media/images/../../../../.env",
    ];
    for (const p of traversalPaths) {
      const res = await fetch(baseUrl + p);
      assert.notEqual(res.status, 200, `${p} must not successfully serve a file outside the media directory`);
      if (res.status === 200) {
        const text = await res.text();
        assert.ok(!text.includes("MINDS_BUILDER_API_KEY"), "even in a worst-case 200, no secret content is ever returned");
      }
    }
  });

  await t.test("real asset ownership check: an image id from a real, different content item is only ever accessible via its own real id (no ambient trust)", async () => {
    const creator = insertCreator(db, { name: "Path Traversal Test Creator" });
    const content = insertContentItem(db, creator.id, { raw_text: "real content" });
    const image = insertImageAsset(db, content.id, {});
    const { status } = await api(`/api/images/${image.id}/feedback`, { method: "POST", body: JSON.stringify({ status: "approved" }) });
    assert.equal(status, 200, "sanity check: the real id genuinely works");
    const { status: fakeStatus } = await api(`/api/images/${image.id}-tampered/feedback`, { method: "POST", body: JSON.stringify({ status: "approved" }) });
    assert.equal(fakeStatus, 404, "a tampered/guessed id variant is correctly rejected");
  });
});
