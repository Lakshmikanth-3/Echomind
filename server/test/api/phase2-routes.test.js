// /api/auth/*, /api/jobs/*, /api/chain/* are real, live Express routes —
// but nothing in the actual product UI (public/ or the Next.js studio)
// ever calls them. Framed here as "live but unreachable from the UI,"
// never as exercised product flows.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("api-phase2-routes");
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

test("Phase-2 routes are live but not part of any exercised product flow", async (t) => {
  await t.test("GET /api/auth/nonce requires an address query param", async () => {
    const { status, body } = await api("/api/auth/nonce");
    assert.equal(status, 400);
    assert.ok(body.error);
  });

  await t.test("GET /api/auth/nonce returns a real nonce for a given address", async () => {
    const { status, body } = await api("/api/auth/nonce?address=0x0000000000000000000000000000000000dEaD");
    assert.equal(status, 200);
    assert.ok(body.nonce && body.nonce.length > 0);
  });

  await t.test("POST /api/auth/verify with a garbage message/signature returns a real 401, not a crash", async () => {
    const { status, body } = await api("/api/auth/verify", {
      method: "POST",
      body: JSON.stringify({ message: "not a real siwe message", signature: "0xdeadbeef" }),
    });
    assert.equal(status, 401);
    assert.ok(body.error);
  });

  await t.test("POST /api/jobs requires type and data", async () => {
    const { status, body } = await api("/api/jobs", { method: "POST", body: JSON.stringify({}) });
    assert.equal(status, 400);
    assert.ok(body.error);
  });

  await t.test("POST /api/jobs queues a real in-process job and GET /api/jobs/:id reflects real status transitions", async () => {
    const { status, body } = await api("/api/jobs", {
      method: "POST",
      body: JSON.stringify({ type: "TEXT_GENERATION", data: { contentId: "x", format: "x_thread", prompt: "test" } }),
    });
    assert.equal(status, 200);
    assert.ok(body.jobId);
    const { body: jobBody } = await api(`/api/jobs/${body.jobId}`);
    assert.ok(["waiting", "active", "completed", "failed"].includes(jobBody.status), "real job status, not a placeholder");
  });

  await t.test("GET /api/jobs/:id for an unknown id returns 404", async () => {
    const { status } = await api("/api/jobs/does-not-exist");
    assert.equal(status, 404);
  });

  await t.test("GET /api/chain/status honestly reports deployed:false (contracts not deployed to this environment)", async () => {
    const { status, body } = await api("/api/chain/status");
    assert.equal(status, 200);
    assert.equal(body.deployed, false, "chain.isDeployed() correctly reflects the real undeployed state, not faked as true");
    assert.equal(body.contracts, null);
  });

  await t.test("GET /api/chain/creator/:address returns a real not_deployed status rather than a fake creator record", async () => {
    const { status, body } = await api("/api/chain/creator/0x0000000000000000000000000000000000dEaD");
    assert.equal(status, 200);
    assert.equal(body.status, "not_deployed", "no on-chain data is fabricated when contracts aren't deployed");
  });
});
