// TC-191/192: API keys never returned to the frontend; environment secrets
// never exposed in the client bundle.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("security-secrets");
const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem, insertMemoryEntry } = require("../fixtures/db-fixtures");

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

// Real secret values are never printed by this suite (even to its own test
// output) — only their presence/absence is checked, via a value read
// directly from process.env at assertion time.
test("TC-191: no configured secret value ever appears in any real HTTP response body", async (t) => {
  const creator = insertCreator(db, { name: "Secrets Test Creator" });
  const content = insertContentItem(db, creator.id, { raw_text: "content for secrets scan" });
  insertMemoryEntry(db, creator.id, { category: "tone", content: "test tone" });

  const secretEnvVars = ["MINDS_BUILDER_API_KEY", "JWT_SECRET", "DEPLOYER_KEY", "ORACLE_PRIVATE_KEY", "PINATA_JWT"];
  const realSecretValues = secretEnvVars.map((k) => process.env[k]).filter((v) => v && v.length > 8);

  const endpointsToScan = [
    "/api/creator",
    "/api/content",
    `/api/content/${content.id}/drafts`,
    "/api/campaigns/open",
    "/api/memory-graph",
    "/api/chain/status",
  ];

  await t.test("scan every real GET response body for any configured secret substring", async () => {
    for (const ep of endpointsToScan) {
      const res = await fetch(baseUrl + ep);
      const text = await res.text();
      for (const secret of realSecretValues) {
        assert.ok(!text.includes(secret), `${ep} response never contains the real value of a configured secret`);
      }
    }
  });

  await t.test("no response header leaks a secret either (e.g. a debug header)", async () => {
    const res = await fetch(baseUrl + "/api/creator");
    const headerText = JSON.stringify([...res.headers.entries()]);
    for (const secret of realSecretValues) {
      assert.ok(!headerText.includes(secret));
    }
  });
});

test("TC-192: environment secrets are not exposed in the Next.js client bundle", () => {
  // Next.js's own build system only inlines env vars prefixed NEXT_PUBLIC_
  // into the client bundle — any bare process.env.X reference to a secret
  // in client-side ('use client') code would either be undefined at runtime
  // or (worse) accidentally get inlined if someone used a NEXT_PUBLIC_
  // prefix on a real secret by mistake. This is a real source-level check
  // of every file in the Next.js app, not an assumption about framework behavior.
  const frontendRoot = path.join(__dirname, "..", "..", "..", "isometric-data-platform-landing-page");
  const secretLookingVars = /NEXT_PUBLIC_\w*(SECRET|PRIVATE_KEY|API_KEY|JWT)\w*/g;

  function walk(dir, results = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".next" || entry.name.startsWith(".git")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, results);
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) results.push(full);
    }
    return results;
  }

  const files = walk(frontendRoot);
  const offenders = [];
  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    const matches = src.match(secretLookingVars);
    if (matches) offenders.push({ file, matches });
  }

  assert.deepEqual(
    offenders,
    [],
    `no NEXT_PUBLIC_-prefixed env var name looks like a secret (which would be a real, severe bug — NEXT_PUBLIC_ vars are ` +
      `always inlined into the client-visible bundle). Found: ${JSON.stringify(offenders)}`
  );
});
