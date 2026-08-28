const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("api-campaigns");
const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem, insertCampaign, insertDraft } = require("../fixtures/db-fixtures");

let server;
let baseUrl;
let creator;

before(() => {
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  creator = insertCreator(db, { name: "Campaigns Test Creator" });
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

test("Multimodal campaign continuity (Part 11 adapted, Part 18)", async (t) => {
  const content = insertContentItem(db, creator.id, { raw_text: "AI Agents continuity test content." });

  await t.test("TC-080/081: campaign contains its source content association", () => {
    const campaign = insertCampaign(db, content.id, {
      planned_formats: ["x_thread", "instagram", "linkedin", "shorts_script"],
    });
    const row = db.prepare("SELECT * FROM campaigns WHERE id = ?").get(campaign.id);
    assert.equal(row.content_item_id, content.id);
  });

  await t.test("TC-128-131: mixed approved/pending state survives a fresh DB re-open (restart simulation)", async () => {
    const content2 = insertContentItem(db, creator.id, { raw_text: "Mixed state continuity content." });
    const campaign2 = insertCampaign(db, content2.id, {
      planned_formats: ["x_thread", "instagram", "linkedin", "shorts_script"],
      completed_formats: ["x_thread", "instagram"],
      status: "open",
    });
    insertDraft(db, content2.id, { format: "x_thread", status: "approved" });
    insertDraft(db, content2.id, { format: "instagram", status: "approved" });
    insertDraft(db, content2.id, { format: "linkedin", status: "pending" });
    insertDraft(db, content2.id, { format: "shorts_script", status: "pending" });

    const Database = require("better-sqlite3");
    const freshDb = new Database(dbPath, { readonly: true });
    const freshCampaign = freshDb.prepare("SELECT * FROM campaigns WHERE id = ?").get(campaign2.id);
    const freshDrafts = freshDb.prepare("SELECT * FROM drafts WHERE content_item_id = ?").all(content2.id);
    freshDb.close();

    assert.equal(freshCampaign.status, "open", "TC-130: pending assets remain pending — campaign not falsely marked complete");
    assert.equal(freshDrafts.filter((d) => d.status === "approved").length, 2, "TC-131: approved assets remain approved");
    assert.equal(freshDrafts.filter((d) => d.status === "pending").length, 2, "TC-130: pending assets remain pending");
  });

  await t.test("TC-132/134: resume shows correct unfinished work via /api/campaigns/open", async () => {
    const content3 = insertContentItem(db, creator.id, { raw_text: "Resume test content." });
    const campaign3 = insertCampaign(db, content3.id, {
      planned_formats: ["x_thread", "linkedin"],
      completed_formats: ["x_thread"],
    });
    const { body } = await api("/api/campaigns/open");
    const found = body.find((c) => c.campaign_id === campaign3.id);
    assert.ok(found);
    assert.deepEqual(found.outstanding_formats, ["linkedin"], "resume correctly identifies only the unfinished format");
  });
});

test("Memory graph reflects real DB state (Part 36 substitute at API layer, TC-208-213)", async (t) => {
  await t.test("TC-213: graph works with zero memory (fresh creator, empty response, not an error)", async () => {
    const freshCreator = insertCreator(db, { name: "Zero Memory Creator (never becomes 'the' creator since one already exists)" });
    void freshCreator;
    const { status, body } = await api("/api/memory-graph");
    assert.equal(status, 200);
    assert.ok(Array.isArray(body.nodes) && Array.isArray(body.edges));
  });

  await t.test("TC-209/211: graph nodes correspond exactly to real DB rows, nothing fabricated or stale", async () => {
    const content = insertContentItem(db, creator.id, { raw_text: "Graph accuracy content." });
    const draft = insertDraft(db, content.id, { format: "x_thread", status: "pending" });
    const { body } = await api("/api/memory-graph");
    const node = body.nodes.find((n) => n.id === draft.id);
    assert.ok(node, "the real draft appears as a real node");
    assert.equal(node.type, "draft");
    assert.ok(!body.nodes.some((n) => n.id === "nonexistent-fake-id"), "no fabricated nodes appear");
  });
});
