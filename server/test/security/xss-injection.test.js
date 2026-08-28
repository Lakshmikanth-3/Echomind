// TC-189/190: malicious script/HTML in text input and in generated content.
// Real finding, not assumed: this server has no server-side HTML
// sanitization anywhere (confirmed by reading server.js — no
// sanitize-html/DOMPurify/xss dependency exists). XSS protection for this
// product is React/Next.js's default output-encoding at RENDER time (every
// {value} interpolation in JSX is escaped unless dangerouslySetInnerHTML is
// used) — this file proves the server stores content verbatim (a real,
// necessary precondition) and documents that the actual XSS defense lives
// client-side, verified separately in the Playwright e2e suite.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("security-xss");
const db = require("../../src/db");
const app = require("../../src/server");
const { insertCreator, insertContentItem, insertDraft } = require("../fixtures/db-fixtures");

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

test("Malicious script/HTML input (TC-189)", async (t) => {
  const XSS_PAYLOAD = '<script>window.__xss_fired = true;</script><img src=x onerror="alert(1)">';

  await t.test("raw_text containing a script tag is accepted and stored verbatim, not rejected or stripped", async () => {
    const { status, body } = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: XSS_PAYLOAD, formats: [] }) });
    assert.equal(status, 200, "no input validation rejects HTML-looking content (real behavior — text is a free-form string field)");
    const row = db.prepare("SELECT raw_text FROM content_items WHERE id = ?").get(body.content_item.id);
    assert.equal(row.raw_text, XSS_PAYLOAD, "confirms: no server-side sanitization strips or escapes this content");
  });

  await t.test("the API response for this content is a JSON content-type, never text/html — the payload can't execute at the HTTP layer itself", async () => {
    const created = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: XSS_PAYLOAD, formats: [] }) });
    const res = await fetch(baseUrl + "/api/content", {});
    assert.match(res.headers.get("content-type"), /application\/json/, "responses are JSON, not directly-renderable HTML — the frontend's React rendering layer is the real XSS boundary, not this API");
    void created;
  });

  await t.test("TC-190: malicious HTML seeded into a draft (simulating a compromised/malicious source) is also stored raw", () => {
    const creator = insertCreator(db, { name: "XSS Test Creator" });
    const content = insertContentItem(db, creator.id, { raw_text: "normal content" });
    const draft = insertDraft(db, content.id, { text: XSS_PAYLOAD });
    const row = db.prepare("SELECT text FROM drafts WHERE id = ?").get(draft.id);
    assert.equal(row.text, XSS_PAYLOAD, "generated/edited content is stored exactly as given — no server-side sanitization layer exists anywhere in this codebase");
  });

  await t.test("REAL FINDING documented: server has zero HTML-sanitization dependency; XSS defense is entirely React's default JSX escaping on the client", () => {
    const pkg = JSON.parse(fs.readFileSync(require.resolve("../../package.json"), "utf8"));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const hasSanitizer = Object.keys(deps).some((d) => /sanitize|dompurify|xss/i.test(d));
    assert.equal(
      hasSanitizer,
      false,
      "confirmed: no sanitize-html/DOMPurify/xss package is a dependency. This is an acceptable, common pattern IF and ONLY IF " +
        "every consumer of this data (public/app.js's escapeHtml() calls, and React/Next.js's default JSX escaping in the " +
        "Studio UI) actually escapes on render — neither this file nor any server-side test can prove that; it must be " +
        "verified at the render layer (see e2e/studio-ingest.spec.ts, which pastes this exact payload through the real UI " +
        "and asserts window.__xss_fired is never set)."
    );
  });
});
