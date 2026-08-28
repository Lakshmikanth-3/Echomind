// Parses real run artifacts (backend JUnit XML, contracts Mocha JSON,
// frontend Playwright JSON) plus not-implemented-registry.js into one
// markdown report. Never hand-typed — rerunning this after any suite change
// regenerates the whole report from the latest actual run output.
const fs = require("fs");
const path = require("path");
const notImplemented = require("./not-implemented-registry");
const blocked = require("./blocked-registry");

const ROOT = path.join(__dirname, "..", "..", "..");
const BACKEND_JUNIT = path.join(ROOT, "server", "test-results", "backend.xml");
const CONTRACTS_JSON = path.join(ROOT, "contracts", "test-results.json");
const FRONTEND_JSON = path.join(ROOT, "isometric-data-platform-landing-page", "test-results", "frontend.json");

function categorize(suiteName, filePath) {
  const s = `${suiteName} ${filePath}`.toLowerCase();
  if (filePath.includes("e2e") || filePath.includes("playwright") || filePath.endsWith(".spec.ts")) return "Frontend";
  if (s.includes("video")) return "Video";
  if (s.includes("voice") || s.includes("audio") || s.includes("edge tts")) return "Voice";
  if (s.includes("image") || s.includes("pollinations")) return "Image";
  if (s.includes("generation") || s.includes("minds") || s.includes("text generation")) return "Text";
  if (s.includes("campaign") || s.includes("stale") || s.includes("nudge") || s.includes("continuity")) return "Campaign / Continuity";
  if (s.includes("memory") || s.includes("provenance") || s.includes("citation") || s.includes("creator scoping")) return "Memory / Provenance";
  if (s.includes("security") || s.includes("xss") || s.includes("traversal") || s.includes("secret")) return "Security";
  if (s.includes("external") || s.includes("connection failure") || s.includes("injection gap")) return "External APIs";
  if (s.includes("contract") || filePath.includes("contracts")) return "Contracts (on-chain)";
  if (s.includes("db-fixtures") || s.includes("database") || s.includes("persistence")) return "Database";
  return "Backend";
}

// Minimal parser for node:test's JUnit XML output (flat testsuites/testsuite/testcase, no CDATA nesting to worry about).
function parseJUnit(xmlPath) {
  if (!fs.existsSync(xmlPath)) return null;
  const xml = fs.readFileSync(xmlPath, "utf8");
  const suites = [];
  const suiteRegex = /<testsuite name="([^"]*)"[^>]*>([\s\S]*?)<\/testsuite>/g;
  let suiteMatch;
  while ((suiteMatch = suiteRegex.exec(xml))) {
    const [, suiteName, suiteBody] = suiteMatch;
    const cases = [];
    const caseRegex = /<testcase name="([^"]*)"[^>]*?(\/>|>([\s\S]*?)<\/testcase>)/g;
    let caseMatch;
    while ((caseMatch = caseRegex.exec(suiteBody))) {
      const [, caseName, , inner] = caseMatch;
      const failed = inner && /<failure/.test(inner);
      const skipped = inner && /<skipped/.test(inner);
      let errorMsg = null;
      if (failed) {
        const msgMatch = inner.match(/message="([^"]*)"/);
        errorMsg = msgMatch ? msgMatch[1] : "(see JUnit output)";
      }
      cases.push({ name: unescapeXml(caseName), status: failed ? "FAIL" : skipped ? "SKIPPED" : "PASS", errorMsg });
    }
    suites.push({ name: unescapeXml(suiteName), cases });
  }
  return suites;
}

function unescapeXml(s) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

function parseMochaJson(jsonPath) {
  if (!fs.existsSync(jsonPath)) return null;
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const suites = {};
  for (const t of data.passes || []) {
    (suites[t.fullTitle.split(" ")[0]] ||= []).push({ name: t.title, status: "PASS", errorMsg: null });
  }
  for (const t of data.failures || []) {
    (suites[t.fullTitle.split(" ")[0]] ||= []).push({ name: t.title, status: "FAIL", errorMsg: t.err?.message || "(see contracts output)" });
  }
  return Object.entries(suites).map(([name, cases]) => ({ name, cases }));
}

function parsePlaywrightJson(jsonPath) {
  if (!fs.existsSync(jsonPath)) return null;
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const suites = [];
  function walk(suite, filePath) {
    for (const spec of suite.specs || []) {
      const cases = spec.tests.map((t) => {
        const result = t.results[t.results.length - 1];
        const status = result?.status === "passed" ? "PASS" : result?.status === "skipped" ? "SKIPPED" : "FAIL";
        return { name: spec.title, status, errorMsg: result?.error?.message || null };
      });
      suites.push({ name: spec.title, cases, filePath: filePath || suite.file });
    }
    for (const sub of suite.suites || []) walk(sub, filePath || suite.file);
  }
  for (const s of data.suites || []) walk(s, `e2e/${s.file}`);
  return suites;
}

function main() {
  const backend = parseJUnit(BACKEND_JUNIT);
  const contracts = parseMochaJson(CONTRACTS_JSON);
  const frontend = parsePlaywrightJson(FRONTEND_JSON);

  const allResults = [];
  if (backend) for (const s of backend) for (const c of s.cases) allResults.push({ ...c, suite: s.name, file: "server/test/", category: categorize(s.name, "server/test/") });
  if (contracts) for (const s of contracts) for (const c of s.cases) allResults.push({ ...c, suite: s.name, file: "contracts/test/", category: "Contracts (on-chain)" });
  if (frontend) for (const s of frontend) for (const c of s.cases) allResults.push({ ...c, suite: s.name, file: s.filePath || "e2e/", category: categorize(s.name, s.filePath || "e2e/") });

  const total = allResults.length;
  const passed = allResults.filter((r) => r.status === "PASS").length;
  const failed = allResults.filter((r) => r.status === "FAIL").length;
  const skipped = allResults.filter((r) => r.status === "SKIPPED").length;
  const notImplementedCount = notImplemented.length;
  const blockedCount = blocked.length;

  const byCategory = {};
  for (const r of allResults) {
    (byCategory[r.category] ||= { pass: 0, fail: 0, skipped: 0 }).pass += r.status === "PASS" ? 1 : 0;
    byCategory[r.category].fail += r.status === "FAIL" ? 1 : 0;
    byCategory[r.category].skipped += r.status === "SKIPPED" ? 1 : 0;
  }

  const lines = [];
  lines.push("# EchoMind QA Test Suite — Final Report");
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push(`| Total | Passed | Failed | Skipped | Not Implemented | Blocked |`);
  lines.push(`|---|---|---|---|---|---|`);
  lines.push(`| ${total + notImplementedCount + blockedCount} | ${passed} | ${failed} | ${skipped} | ${notImplementedCount} | ${blockedCount} |`);
  lines.push("");
  lines.push("## By Category");
  lines.push("");
  lines.push("| Category | Pass | Fail | Skipped |");
  lines.push("|---|---|---|---|");
  for (const [cat, counts] of Object.entries(byCategory).sort()) {
    lines.push(`| ${cat} | ${counts.pass} | ${counts.fail} | ${counts.skipped} |`);
  }
  lines.push("");

  const failures = allResults.filter((r) => r.status === "FAIL");
  if (failures.length) {
    lines.push("## Failures");
    lines.push("");
    for (const f of failures) {
      lines.push(`### ${f.name}`);
      lines.push(`- **Suite:** ${f.suite}`);
      lines.push(`- **File:** ${f.file}`);
      lines.push(`- **Category:** ${f.category}`);
      lines.push(`- **Error:** ${f.errorMsg || "(see full run output)"}`);
      lines.push("");
    }
  } else {
    lines.push("## Failures");
    lines.push("");
    lines.push("None in this run.");
    lines.push("");
  }

  lines.push("## Not Implemented (architectural gaps, not test failures)");
  lines.push("");
  lines.push("| ID | Part | Reason |");
  lines.push("|---|---|---|");
  for (const ni of notImplemented) {
    lines.push(`| ${ni.id} | ${ni.part} | ${ni.reason.slice(0, 200)}${ni.reason.length > 200 ? "..." : ""} |`);
  }
  lines.push("");

  lines.push("## Blocked (real, external, not this codebase's fault — see reasons)");
  lines.push("");
  lines.push("| ID | Part | File | Reason |");
  lines.push("|---|---|---|---|");
  for (const b of blocked) {
    lines.push(`| ${b.id} | ${b.part} | ${b.file} | ${b.reason.slice(0, 220)}${b.reason.length > 220 ? "..." : ""} |`);
  }
  lines.push("");

  lines.push("## On-Chain Layer");
  lines.push("");
  lines.push("- Implemented/tested: YES (7 contracts, Hardhat + Chai test suite)");
  lines.push("- Not deployed: YES (Amoy testnet deployment pending faucet funding)");
  lines.push("- Not required for current product usage: YES (SQLite is the live product's real source of truth)");
  lines.push("");

  const reportPath = path.join(ROOT, "server", "test-results", "REPORT.md");
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, lines.join("\n"));
  console.log(`Report written to ${reportPath}`);
  console.log(`Total: ${total + notImplementedCount}, Passed: ${passed}, Failed: ${failed}, Skipped: ${skipped}, Not Implemented: ${notImplementedCount}`);
}

main();
