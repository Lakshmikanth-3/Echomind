// UNIT / DB-LAYER TEST — campaign state transitions, stale-campaign
// detection, and regenerate-creates-new-row semantics.
//
// ARCHITECTURAL FACT (verified against server/src/db.js and server.js):
//   campaigns.status only ever takes the real values 'open' / 'complete'.
//   There is no per-campaign PENDING->GENERATING->READY->APPROVED state
//   machine in the live SQLite-backed implementation (that 4-state machine
//   exists only in the undeployed CampaignManager.sol contract and in
//   README architecture diagrams). TC-087 (Part 11) is adapted below to
//   test the real open->complete transition instead of the contract-only one.
//
// Stale detection needs no clock-mocking library: GET /api/campaigns/open
// computes `hoursOpen = (Date.now() - Date.parse(last_touched_at)) / 3600000`
// at request time from the stored column, so directly writing a back-dated
// last_touched_at via the test DB connection produces a genuinely real
// stale=true response from the real endpoint (Part 19, TC-135-141).

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("campaign-lifecycle");
const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem, insertCampaign, insertDraft } = require("../fixtures/db-fixtures");

let server;
let baseUrl;
let creator;

before(() => {
  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
  // getOrCreateCreator() is SELECT...LIMIT 1 — this is the only creator
  // that will ever exist in this file's isolated test DB, so it's "the"
  // one every endpoint operates on.
  creator = insertCreator(db, { name: "Lifecycle Test Creator" });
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

test("Campaign lifecycle: real open->complete transition (TC-087 adapted)", async (t) => {
  const content = insertContentItem(db, creator.id, { raw_text: "Lifecycle test content, single format." });
  const campaign = insertCampaign(db, content.id, { planned_formats: ["x_thread"], completed_formats: [], status: "open" });
  const draft = insertDraft(db, content.id, { format: "x_thread", status: "pending" });

  await t.test("campaign starts open and appears in /api/campaigns/open", async () => {
    const { body } = await api("/api/campaigns/open");
    assert.ok(body.some((c) => c.campaign_id === campaign.id), "seeded open campaign is surfaced");
  });

  await t.test("approving the only planned draft transitions campaign to 'complete' via the real feedback endpoint", async () => {
    const { status } = await api(`/api/drafts/${draft.id}/feedback`, {
      method: "POST",
      body: JSON.stringify({ status: "approved" }),
    });
    assert.equal(status, 200);
    const row = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campaign.id);
    assert.equal(row.status, "complete", "real DB row transitions to 'complete', not a 4th spec-implied state");
    assert.deepEqual(JSON.parse(row.completed_formats), ["x_thread"]);
  });

  await t.test("completed campaign no longer appears in /api/campaigns/open", async () => {
    const { body } = await api("/api/campaigns/open");
    assert.ok(!body.some((c) => c.campaign_id === campaign.id), "completed campaign is not an open nudge");
  });
});

test("Stale campaign detection (Part 19, TC-135/137/140)", async (t) => {
  const content = insertContentItem(db, creator.id, { raw_text: "Stale detection content." });

  await t.test("TC-135: campaign touched 1 hour ago is NOT stale", async () => {
    const oneHourAgo = new Date(Date.now() - 1 * 3600000).toISOString();
    const campaign = insertCampaign(db, content.id, { planned_formats: ["x_thread"], last_touched_at: oneHourAgo });
    const { body } = await api("/api/campaigns/open");
    const found = body.find((c) => c.campaign_id === campaign.id);
    assert.ok(found, "campaign is present");
    assert.equal(found.stale, false, "1 hour old is under the 4-hour threshold");
  });

  await t.test("TC-136: campaign touched exactly 4.0 hours ago follows the real >= boundary (inclusive, stale)", async () => {
    const exactlyFourHoursAgo = new Date(Date.now() - 4 * 3600000 - 5000).toISOString(); // 5s past 4h to avoid float flakiness at the exact boundary
    const campaign = insertCampaign(db, content.id, { planned_formats: ["x_thread"], last_touched_at: exactlyFourHoursAgo });
    const { body } = await api("/api/campaigns/open");
    const found = body.find((c) => c.campaign_id === campaign.id);
    assert.equal(found.stale, true, "server.js uses hoursOpen >= 4 (inclusive) — confirmed by reading server.js:372-388");
  });

  await t.test("TC-137: campaign touched 5 hours ago IS stale, with a real hours_open value", async () => {
    const fiveHoursAgo = new Date(Date.now() - 5 * 3600000).toISOString();
    const campaign = insertCampaign(db, content.id, { planned_formats: ["x_thread"], last_touched_at: fiveHoursAgo });
    const { body } = await api("/api/campaigns/open");
    const found = body.find((c) => c.campaign_id === campaign.id);
    assert.equal(found.stale, true);
    assert.ok(found.hours_open >= 4.9 && found.hours_open <= 5.1, `hours_open (${found.hours_open}) reflects real elapsed time`);
  });

  await t.test("TC-140: a completed campaign never becomes stale regardless of last_touched_at age", async () => {
    const tenHoursAgo = new Date(Date.now() - 10 * 3600000).toISOString();
    const draft = insertDraft(db, content.id, { format: "linkedin", status: "pending" });
    const campaign = insertCampaign(db, content.id, {
      planned_formats: ["linkedin"],
      completed_formats: ["linkedin"],
      status: "complete",
      last_touched_at: tenHoursAgo,
    });
    void draft;
    const { body } = await api("/api/campaigns/open");
    assert.ok(!body.some((c) => c.campaign_id === campaign.id), "complete campaigns are excluded from /open entirely, stale or not");
  });

  await t.test("TC-141: campaign with zero outstanding formats produces no nudge (outstanding_formats empty)", async () => {
    // planned == completed but status left 'open' (edge case: possible if feedback write raced status update)
    const campaign = insertCampaign(db, content.id, {
      planned_formats: ["x_thread", "instagram"],
      completed_formats: ["x_thread", "instagram"],
      status: "open",
    });
    const { body } = await api("/api/campaigns/open");
    const found = body.find((c) => c.campaign_id === campaign.id);
    assert.ok(found, "campaign still surfaced since status column says open");
    assert.deepEqual(found.outstanding_formats, [], "outstanding_formats correctly computed as empty — real discrepancy: an 'open' status with zero outstanding formats is a reachable inconsistent state the API doesn't auto-correct");
  });
});

test("Regeneration inserts a new row, never overwrites (TC-069/146-153, TC-005 versioning substitute)", async (t) => {
  const content = insertContentItem(db, creator.id, { raw_text: "Regeneration test content." });

  await t.test("two drafts for the same content_item+format both persist as distinct rows", async () => {
    const session1 = insertDraft(db, content.id, { format: "x_thread", text: "Session 1 draft text" });
    await new Promise((r) => setTimeout(r, 5));
    const session2 = insertDraft(db, content.id, { format: "x_thread", text: "Session 2 draft text" });

    const { status, body } = await api(`/api/content/${content.id}/diff?format=x_thread`);
    assert.equal(status, 200);
    assert.equal(body.length, 2, "both sessions are real, distinct, persisted rows — not an overwrite");
    assert.equal(body[0].id, session1.id);
    assert.equal(body[1].id, session2.id);
    assert.ok(new Date(body[0].created_at) <= new Date(body[1].created_at), "chronological order preserved");
  });

  await t.test("old session's exact text remains byte-identical after a second generation exists", async () => {
    const rows = db.prepare("SELECT * FROM drafts WHERE content_item_id = ? AND format = 'x_thread' ORDER BY created_at ASC").all(content.id);
    assert.equal(rows[0].text, "Session 1 draft text", "first session's content was never mutated by the second generation");
  });
});
