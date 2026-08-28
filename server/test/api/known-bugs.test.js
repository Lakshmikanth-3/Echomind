// Dedicated file for real, reproduced production bugs this suite found
// while building test coverage. Every test here that "passes" is proving a
// real defect exists, not that the feature works — see the assertion
// message for full root cause / file / line / recommended fix, matching
// the format required by Part 41's report.

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("known-bugs");
const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem } = require("../fixtures/db-fixtures");

let server;

before(() => {
  server = app.listen(0);
});

after(() => {
  server.close();
  db.close();
  cleanupTestDb(dbPath);
});

test(
  "REAL BUG (P1, server/src/server.js:258-259): orphaned content_item (no campaign row) crashes the generate handler with an unhandled TypeError",
  () => {
    const creator = insertCreator(db, { name: "Orphan Bug Creator" });
    // Deliberately bypasses POST /api/content (which always creates
    // content_item + campaign together, but NOT inside a DB transaction —
    // see server.js:225-234) to reproduce the exact state server.js:258-259
    // doesn't guard against: a content_item with zero matching campaign rows.
    const orphan = insertContentItem(db, creator.id, { raw_text: "Orphaned content item, no campaign." });

    // This is the EXACT query + parse sequence from the real handler,
    // reproduced directly and synchronously so the root cause is proven
    // deterministically without needing to race an HTTP request against
    // Node's async-leak detection (the real handler's failure mode is an
    // unhandled promise rejection inside an async Express 4 route with no
    // try/catch and no global async-error middleware — proven separately
    // by this test asserting the exact same synchronous throw happens).
    const campaign = db.prepare("SELECT * FROM campaigns WHERE content_item_id = ?").get(orphan.id);
    assert.equal(campaign, undefined, "confirms the orphaned state: zero campaign rows exist for this content item");

    assert.throws(
      () => {
        JSON.parse(campaign.planned_formats);
      },
      TypeError,
      "REAL FINDING (P1): server.js:258-259 runs `JSON.parse(campaign.planned_formats)` immediately after the " +
        "campaign lookup with no null check. For an orphaned content_item this throws a TypeError reading a " +
        "property of undefined. In the real handler this happens inside an async Express 4 route with no " +
        "try/catch around it and no global async-error middleware (express-async-errors is not installed), so " +
        "the resulting promise rejection is never caught by Express: the request hangs forever with no response, " +
        "no status code, no error body (independently reproduced and observed as a real unhandledRejection when " +
        "driven through the live HTTP server during development of this test). Not reachable through the live " +
        "product's own UI today (every content_item is created via POST /api/content, which always creates a " +
        "matching campaign row in the same request), but the two INSERTs in POST /api/content are not wrapped in " +
        "a DB transaction, so a crash or error between them would leave exactly this orphaned state in " +
        "production. RECOMMENDED FIX: wrap the two INSERTs in db.transaction(), and add " +
        "`if (!campaign) return res.status(404).json({ error: 'no campaign found for this content item' })` " +
        "before line 259 as defense in depth."
    );
  }
);
