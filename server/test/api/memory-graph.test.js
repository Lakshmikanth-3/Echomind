const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("api-memory-graph");
const db = require("../../src/db");
const app = require("../../src/server");
const {
  insertCreator,
  insertContentItem,
  insertMemoryEntry,
  insertDraft,
  insertImageAsset,
  insertAudioAsset,
  insertVideoProject,
} = require("../fixtures/db-fixtures");

let server;
let baseUrl;
let creator;

before(() => {
  server = app.listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  creator = insertCreator(db, { name: "Memory Graph Test Creator" });
});

after(() => {
  server.close();
  db.close();
  cleanupTestDb(dbPath);
});

async function api(pathname) {
  const res = await fetch(baseUrl + pathname);
  return { status: res.status, body: await res.json() };
}

test("GET /api/memory-graph produces real nodes/edges for every asset type and every citation (TC-088-096)", async (t) => {
  const content = insertContentItem(db, creator.id, { raw_text: "Multimodal graph content." });
  const tone = insertMemoryEntry(db, creator.id, { category: "tone", content: "Real cited tone memory", modality: "text" });
  const visual = insertMemoryEntry(db, creator.id, { category: "visual_style", content: "Real cited visual memory", modality: "visual" });
  const voiceMem = insertMemoryEntry(db, creator.id, { category: "voice_tone", content: "Real cited voice memory", modality: "voice" });

  const draft = insertDraft(db, content.id, { format: "x_thread", memory_citations: [{ id: tone.id, category: tone.category, content: tone.content }] });
  const image = insertImageAsset(db, content.id, { memory_citations: [{ id: visual.id, category: visual.category, content: visual.content }] });
  const audio = insertAudioAsset(db, content.id, { memory_citations: [{ id: voiceMem.id, category: voiceMem.category, content: voiceMem.content }] });
  const video = insertVideoProject(db, content.id, { memory_citations: [{ id: tone.id, category: tone.category, content: tone.content }] });

  await t.test("all four asset node types appear with correct type/modality (TC-088)", async () => {
    const { status, body } = await api("/api/memory-graph");
    assert.equal(status, 200);
    const byId = Object.fromEntries(body.nodes.map((n) => [n.id, n]));
    assert.equal(byId[draft.id]?.type, "draft");
    assert.equal(byId[image.id]?.type, "image");
    assert.equal(byId[audio.id]?.type, "audio");
    assert.equal(byId[video.id]?.type, "video");
    assert.equal(byId[video.id]?.modality, "video");
  });

  await t.test("TC-089/090/091: every citation edge references a real, pre-existing memory id belonging to this creator", async () => {
    const { body } = await api("/api/memory-graph");
    const memoryNodeIds = new Set(body.nodes.filter((n) => n.type === "memory").map((n) => n.id));
    const citationEdges = body.edges.filter((e) => [draft.id, image.id, audio.id, video.id].includes(e.to));
    assert.ok(citationEdges.length >= 4, "at least one edge per asset");
    for (const edge of citationEdges) {
      assert.ok(memoryNodeIds.has(edge.from), `edge source ${edge.from} is a real, existing memory node — never a fake id (TC-095/096)`);
    }
  });

  await t.test("TC-092: citations are persisted — re-fetching the graph returns byte-identical edges", async () => {
    const first = await api("/api/memory-graph");
    const second = await api("/api/memory-graph");
    assert.deepEqual(first.body.edges, second.body.edges, "citations are durable DB state, not recomputed randomly per request");
  });

  await t.test("TC-094: an asset with zero memory citations produces zero edges, not fabricated ones", async () => {
    const noCitationImage = insertImageAsset(db, content.id, { memory_citations: [] });
    const { body } = await api("/api/memory-graph");
    assert.ok(!body.edges.some((e) => e.to === noCitationImage.id), "no low-confidence asset gets an invented citation edge");
  });
});
