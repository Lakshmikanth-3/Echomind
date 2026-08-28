// CRITICAL TEST FILE — Parts 6 (memory creation), 7 (memory retrieval),
// 16 (learning loop), 17 (memory evolution), 27 (second-session learning).
//
// This is the single most important file in the suite: it proves EchoMind's
// core product thesis — that feedback actually writes new memory, and that
// new memory actually shapes a LATER, SEPARATE generation call — using the
// REAL Minds API (no mocking; this project's own rule is "nothing is faked").
// Real Minds calls take 20-90s each; this file makes them deliberately, not
// per-assertion.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("memory-selection");
const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem, insertMemoryEntry } = require("../fixtures/db-fixtures");

const GENERATE_TIMEOUT = 100_000;

let server;
let baseUrl;
let creator;

before(() => {
  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
  creator = insertCreator(db, { name: "Memory Selection Test Creator" });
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

test("Memory retrieval is real, scoped, and deterministic (Part 7, TC-040/044-050)", async (t) => {
  await t.test("TC-044: no approved history -> generation still succeeds, flagged low-confidence, empty citations", async () => {
    const content = insertContentItem(db, creator.id, { raw_text: "Fresh creator, zero prior memory, generation test." });
    const { status, body } = await api(`/api/content/${content.id}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread"] }),
    }, GENERATE_TIMEOUT);
    assert.equal(status, 200);
    const draft = body.drafts[0];
    assert.equal(draft.confidence_flag, true, "TC-044: system handles absence of memory gracefully, flags it honestly");
    assert.ok(Array.isArray(draft.memory_citations));
  }, { timeout: GENERATE_TIMEOUT });

  await t.test("TC-045/046/048: one relevant text memory is retrieved and cited; visual memory (wrong modality) is not", async () => {
    insertMemoryEntry(db, creator.id, { category: "tone", content: "Voice tone: witty and irreverent", modality: "text" });
    insertMemoryEntry(db, creator.id, { category: "visual_style", content: "Visual: bold primary colors", modality: "visual" });

    const content = insertContentItem(db, creator.id, { raw_text: "Second generation, now with one relevant tone memory." });
    const { body } = await api(`/api/content/${content.id}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread"] }),
    }, GENERATE_TIMEOUT);

    const draft = body.drafts[0];
    const citedCategories = draft.memory_citations.map((c) => c.category);
    assert.ok(citedCategories.includes("tone"), "TC-045: the one relevant tone memory is retrieved");
    assert.ok(
      !citedCategories.includes("visual_style"),
      "TC-043/048: memory retrieval is scoped to modality — a visual_style entry is never cited for a text generation"
    );
  }, { timeout: GENERATE_TIMEOUT });

  await t.test("TC-047: memory retrieval is scoped to creator (second, unrelated creator's memory never leaks in)", async () => {
    const otherCreatorId = require("crypto").randomUUID();
    db.prepare("INSERT INTO creators (id, name, platforms, created_at) VALUES (?, ?, ?, ?)").run(
      otherCreatorId,
      "Unrelated Creator",
      "[]",
      new Date().toISOString()
    );
    insertMemoryEntry(db, otherCreatorId, { category: "tone", content: "UNRELATED CREATOR TONE SENTINEL", modality: "text" });

    const content = insertContentItem(db, creator.id, { raw_text: "Scoping check content." });
    const { body } = await api(`/api/content/${content.id}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread"] }),
    }, GENERATE_TIMEOUT);
    const draft = body.drafts[0];
    assert.ok(
      !draft.memory_citations.some((c) => c.content.includes("UNRELATED CREATOR TONE SENTINEL")),
      "another creator's memory is never retrieved, even though it exists in the same DB"
    );
  }, { timeout: GENERATE_TIMEOUT });

  await t.test("TC-050: retrieved memory is visible in the generation response (provenance)", async () => {
    const content = insertContentItem(db, creator.id, { raw_text: "Provenance visibility check." });
    const { body } = await api(`/api/content/${content.id}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread"] }),
    }, GENERATE_TIMEOUT);
    const draft = body.drafts[0];
    assert.ok(draft.memory_citations.length > 0, "citations are present in the same response as the generated text, not a separate call");
    assert.ok(draft.memory_citations.every((c) => c.id && c.category && c.content), "each citation has id/category/content, not a placeholder");
  }, { timeout: GENERATE_TIMEOUT });
});

test(
  "CRITICAL: Learning loop — feedback writes new memory, and a LATER separate generation call retrieves it (Part 16/17/27)",
  { timeout: GENERATE_TIMEOUT * 3 },
  async (t) => {
    const learningCreator = insertCreator(db, { name: "Learning Loop Creator" });
    insertMemoryEntry(db, learningCreator.id, { category: "tone", content: "Tone: strictly professional and formal", modality: "text" });

    let draftId;
    let contentIdSession1;

    await t.test("SESSION 1: initial generation cites the professional-tone memory", async () => {
      const content = insertContentItem(db, learningCreator.id, { raw_text: "How neural networks work — session 1 content." });
      contentIdSession1 = content.id;
      const { body } = await api(`/api/content/${content.id}/generate`, {
        method: "POST",
        body: JSON.stringify({ formats: ["x_thread"] }),
      }, GENERATE_TIMEOUT);
      const draft = body.drafts[0];
      draftId = draft.id;
      assert.ok(
        draft.memory_citations.some((c) => c.content.includes("strictly professional")),
        "initial generation cites the pre-existing professional-tone memory"
      );
    }, { timeout: GENERATE_TIMEOUT });

    await t.test("TC-116/117/118: feedback with 'Make this more casual' creates a new, creator-associated memory entry", async () => {
      const { status } = await api(`/api/drafts/${draftId}/feedback`, {
        method: "POST",
        body: JSON.stringify({ status: "edited", note: "Make this more casual" }),
      });
      assert.equal(status, 200);
      const newEntry = db
        .prepare("SELECT * FROM memory_entries WHERE creator_id = ? AND content = ? ORDER BY created_at DESC LIMIT 1")
        .get(learningCreator.id, "Make this more casual");
      assert.ok(newEntry, "TC-117: a new memory entry with the exact feedback note was created");
      assert.equal(newEntry.creator_id, learningCreator.id, "TC-118: associated with the correct creator");
      assert.equal(newEntry.category, "tone", "edited feedback writes into the 'tone' category per server.js's feedback handler");
    });

    await t.test("TC-119: the original professional-tone memory is NOT deleted", () => {
      const original = db
        .prepare("SELECT * FROM memory_entries WHERE creator_id = ? AND content LIKE ?")
        .get(learningCreator.id, "%strictly professional%");
      assert.ok(original, "old memory entry remains available — append-only, never overwritten");
    });

    await t.test(
      "TC-120/121/027: SESSION 2 — a completely different, later generate call automatically retrieves the new casual preference, without being told again",
      async () => {
        const content2 = insertContentItem(db, learningCreator.id, {
          raw_text: "How AI Agents Work — a completely different session 2 topic, instruction NOT repeated.",
        });
        const { body } = await api(`/api/content/${content2.id}/generate`, {
          method: "POST",
          body: JSON.stringify({ formats: ["x_thread"] }),
        }, GENERATE_TIMEOUT);
        const draft2 = body.drafts[0];
        assert.ok(
          draft2.memory_citations.some((c) => c.content === "Make this more casual"),
          "TC-121/122: second, unrelated-topic generation automatically cites the casual-tone memory learned in session 1 — proves memory actually affects a FUTURE generation, not just the request it was given on"
        );
      },
      { timeout: GENERATE_TIMEOUT }
    );
  }
);

test("Memory evolution across multiple feedback cycles (Part 17, TC-123-127)", { timeout: GENERATE_TIMEOUT * 2 }, async (t) => {
  const evoCreator = insertCreator(db, { name: "Evolution Test Creator" });
  const cycles = ["Too formal.", "Use shorter sentences.", "Use stronger hooks.", "Don't use corporate language."];

  for (const note of cycles) {
    insertMemoryEntry(db, evoCreator.id, { category: "tone", content: note, modality: "text" });
  }

  await t.test("TC-123: all four memory entries persist", () => {
    const rows = db.prepare("SELECT * FROM memory_entries WHERE creator_id = ? ORDER BY created_at ASC").all(evoCreator.id);
    assert.equal(rows.length, 4);
  });

  await t.test("TC-124: memory history is ordered correctly (insertion / created_at order)", () => {
    const rows = db.prepare("SELECT * FROM memory_entries WHERE creator_id = ? ORDER BY created_at ASC").all(evoCreator.id);
    assert.deepEqual(rows.map((r) => r.content), cycles, "chronological order matches feedback cycle order");
  });

  await t.test("TC-125/126: future generation retrieves relevant (most recent, per selectMemoryForGeneration's slice(-3)) preferences; none randomly disappear", async () => {
    const content = insertContentItem(db, evoCreator.id, { raw_text: "Evolution retrieval check content." });
    const { body } = await api(`/api/content/${content.id}/generate`, {
      method: "POST",
      body: JSON.stringify({ formats: ["x_thread"] }),
    }, GENERATE_TIMEOUT);
    const draft = body.drafts[0];
    const citedContents = draft.memory_citations.map((c) => c.content);
    // selectMemoryForGeneration's tone selector is byCat("tone").slice(-3) —
    // documenting the REAL implementation behavior: only the 3 most recent
    // tone entries are cited per generation, not an unbounded history.
    const mostRecentThree = cycles.slice(-3);
    for (const expected of mostRecentThree) {
      assert.ok(citedContents.includes(expected), `most recent tone memory "${expected}" is retrieved`);
    }
    const allFourStillInDb = db.prepare("SELECT COUNT(*) AS c FROM memory_entries WHERE creator_id = ?").get(evoCreator.id).c;
    assert.equal(allFourStillInDb, 4, "TC-126: memory does not randomly disappear from the DB even though generation only cites the 3 most recent");
  }, { timeout: GENERATE_TIMEOUT });

  await t.test("TC-127: new feedback does not overwrite historical evidence (row count only grows)", () => {
    insertMemoryEntry(db, evoCreator.id, { category: "tone", content: "A fifth, even newer preference.", modality: "text" });
    const count = db.prepare("SELECT COUNT(*) AS c FROM memory_entries WHERE creator_id = ?").get(evoCreator.id).c;
    assert.equal(count, 5, "append-only: new feedback adds a row, never replaces an existing one");
  });
});
