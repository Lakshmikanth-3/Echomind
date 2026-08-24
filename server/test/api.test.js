// Full end-to-end test suite for the EchoMind backend.
// Runs against a throwaway SQLite DB (via ECHOMIND_DB_PATH) and a dedicated
// Minds conversation alias (via MINDS_CONVERSATION_ALIAS) so it never touches
// real product data or the real "echomind-main" conversation history.
// Generation/score endpoints hit the REAL Minds API (no mocking) - expect
// this suite to take a few minutes.

const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs");
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const RUN_ID = `${process.pid}-${Date.now()}`;
process.env.ECHOMIND_DB_PATH = path.join(os.tmpdir(), `echomind-test-${RUN_ID}.db`);
process.env.MINDS_CONVERSATION_ALIAS = `echomind-test-${RUN_ID}`;

const app = require("../src/server");
const db = require("../src/db");

const GENERATE_TIMEOUT = 100_000; // real Minds generation calls take ~30-40s
const SCORE_TIMEOUT = 60_000;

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
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      fs.unlinkSync(process.env.ECHOMIND_DB_PATH + suffix);
    } catch {
      // best-effort cleanup; ignore if the OS still holds a lock
    }
  }
});

async function api(pathname, options = {}) {
  const res = await fetch(baseUrl + pathname, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

test("EchoMind backend, full flow against the real Minds API", async (t) => {
  let creatorId;
  let contentId;
  let contentIdSingleFormat;
  let draftId;

  await t.test("GET /api/creator auto-creates a creator in the fresh test DB", async () => {
    const { status, body } = await api("/api/creator");
    assert.equal(status, 200);
    assert.ok(body.id);
    assert.equal(body.name, "Unnamed Creator");
    assert.deepEqual(body.platforms, []);
    creatorId = body.id;
  });

  await t.test("PUT /api/creator updates name and platforms", async () => {
    const { status, body } = await api("/api/creator", {
      method: "PUT",
      body: JSON.stringify({ name: "Test Creator", platforms: ["X", "LinkedIn"] }),
    });
    assert.equal(status, 200);
    assert.equal(body.name, "Test Creator");
    assert.deepEqual(body.platforms, ["X", "LinkedIn"]);

    const check = await api("/api/creator");
    assert.equal(check.body.id, creatorId);
    assert.equal(check.body.name, "Test Creator");
  });

  await t.test("POST /api/content rejects missing raw_text", async () => {
    const { status, body } = await api("/api/content", {
      method: "POST",
      body: JSON.stringify({}),
    });
    assert.equal(status, 400);
    assert.ok(body.error);
  });

  await t.test("POST /api/content creates a content item and an open campaign", async () => {
    const { status, body } = await api("/api/content", {
      method: "POST",
      body: JSON.stringify({
        raw_text: "Automated test transcript about why persistent memory matters for repurposing agents.",
        formats: ["x_thread"],
      }),
    });
    assert.equal(status, 200);
    assert.ok(body.content_item.id);
    assert.equal(body.campaign.status, "open");
    assert.deepEqual(body.campaign.planned_formats, ["x_thread"]);
    contentId = body.content_item.id;
  });

  await t.test("GET /api/content lists the created item", async () => {
    const { status, body } = await api("/api/content");
    assert.equal(status, 200);
    assert.ok(body.some((c) => c.id === contentId));
  });

  await t.test("POST /api/content/:id/generate 404s for an unknown content id", async () => {
    const { status, body } = await api("/api/content/does-not-exist/generate", {
      method: "POST",
      body: JSON.stringify({}),
    });
    assert.equal(status, 404);
    assert.ok(body.error);
  });

  await t.test(
    "POST /api/content/:id/generate produces a real draft via the Minds API (session 1)",
    { timeout: GENERATE_TIMEOUT },
    async () => {
      const { status, body } = await api(`/api/content/${contentId}/generate`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      assert.equal(status, 200);
      assert.equal(body.drafts.length, 1);
      const draft = body.drafts[0];
      assert.equal(draft.format, "x_thread");
      assert.equal(typeof draft.text, "string");
      assert.ok(draft.text.length > 0, "draft text should be non-empty real model output");
      assert.equal(draft.status, "pending");
      assert.equal(draft.confidence_flag, true, "no approved examples yet -> should be flagged low-confidence");
      assert.ok(Array.isArray(draft.memory_citations));
      draftId = draft.id;
    }
  );

  await t.test("GET /api/content/:id/drafts returns the generated draft", async () => {
    const { status, body } = await api(`/api/content/${contentId}/drafts`);
    assert.equal(status, 200);
    assert.ok(body.some((d) => d.id === draftId));
  });

  await t.test("POST /api/drafts/:id/feedback rejects an invalid status", async () => {
    const { status, body } = await api(`/api/drafts/${draftId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ status: "not-a-real-status" }),
    });
    assert.equal(status, 400);
    assert.ok(body.error);
  });

  await t.test("POST /api/drafts/:id/feedback approves the draft, writes memory, closes the campaign", async () => {
    const { status, body } = await api(`/api/drafts/${draftId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ status: "approved" }),
    });
    assert.equal(status, 200);
    assert.equal(body.status, "approved");

    const memoryRow = db
      .prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'approved_example'")
      .get(draftId);
    assert.ok(memoryRow, "approving a draft should write a real approved_example memory entry");

    const openCampaigns = await api("/api/campaigns/open");
    assert.ok(
      !openCampaigns.body.some((c) => c.content_item_id === contentId),
      "campaign should no longer be open once its only planned format is approved"
    );
  });

  await t.test(
    "POST /api/content/:id/generate again produces a session-2 draft with citations from session 1's approved memory",
    { timeout: GENERATE_TIMEOUT },
    async () => {
      const { status, body } = await api(`/api/content/${contentId}/generate`, {
        method: "POST",
        body: JSON.stringify({ formats: ["x_thread"] }),
      });
      assert.equal(status, 200);
      const draft = body.drafts[0];
      assert.ok(draft.text.length > 0);
      assert.ok(
        draft.memory_citations.some((c) => c.category === "approved_example"),
        "second-session generation should cite the memory approved in session 1"
      );
    }
  );

  await t.test("GET /api/content/:id/diff shows both sessions' drafts for the format, in order", async () => {
    const { status, body } = await api(`/api/content/${contentId}/diff?format=x_thread`);
    assert.equal(status, 200);
    assert.equal(body.length, 2, "expected one draft per generation call");
    assert.ok(new Date(body[0].created_at) <= new Date(body[1].created_at));
  });

  await t.test(
    "GET /api/content/:id/score computes a real similarity score from the Minds API",
    { timeout: SCORE_TIMEOUT },
    async () => {
      const { status, body } = await api(`/api/content/${contentId}/score?format=x_thread`);
      assert.equal(status, 200);
      assert.ok(body.basis >= 1, "should be scored against at least the one approved example");
      assert.ok(typeof body.score === "number" && body.score >= 0 && body.score <= 100);
    }
  );

  await t.test("GET /api/content/:id/score 404s when no draft exists for the format", async () => {
    const { status, body } = await api(`/api/content/${contentId}/score?format=linkedin`);
    assert.equal(status, 404);
    assert.ok(body.error);
  });

  await t.test(
    "Continuity: a campaign with an unreviewed format stays open and is surfaced with outstanding_formats",
    { timeout: GENERATE_TIMEOUT },
    async () => {
      const created = await api("/api/content", {
        method: "POST",
        body: JSON.stringify({
          raw_text: "Second automated test transcript, used to exercise continuity across formats.",
          formats: ["x_thread", "linkedin"],
        }),
      });
      contentIdSingleFormat = created.body.content_item.id;

      const generated = await api(`/api/content/${contentIdSingleFormat}/generate`, {
        method: "POST",
        body: JSON.stringify({ formats: ["x_thread"] }),
      });
      await api(`/api/drafts/${generated.body.drafts[0].id}/feedback`, {
        method: "POST",
        body: JSON.stringify({ status: "approved" }),
      });

      const open = await api("/api/campaigns/open");
      const campaign = open.body.find((c) => c.content_item_id === contentIdSingleFormat);
      assert.ok(campaign, "campaign should still be open: linkedin was planned but never generated/approved");
      assert.deepEqual(campaign.outstanding_formats, ["linkedin"]);
    }
  );

  await t.test("GET /api/memory-graph exposes nodes for memory entries and drafts, with citation edges", async () => {
    const { status, body } = await api("/api/memory-graph");
    assert.equal(status, 200);
    assert.ok(body.nodes.some((n) => n.type === "memory" && n.category === "approved_example"));
    assert.ok(body.nodes.some((n) => n.type === "draft"));
    assert.ok(body.edges.length > 0, "session-2 draft should have at least one citation edge to session-1 memory");
  });
});
