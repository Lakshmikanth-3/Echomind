// This file's job is to formally DOCUMENT (with a real, code-level check,
// not an assumption) why Pollinations.ai and Microsoft Edge TTS cannot get
// the same real-connection-failure-injection treatment as Minds
// (external/minds-connection-failure.test.js). This is the home for the
// NOT_IMPLEMENTED reasoning referenced by report/not-implemented-registry.js
// for "real provider failure injection: Pollinations / Edge TTS."
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("Pollinations.ai has no configurable base URL — real failure injection is not possible without touching production code", () => {
  const imageSrc = fs.readFileSync(require.resolve("../../src/image.js"), "utf8");
  assert.match(
    imageSrc,
    /const BASE_URL = "https:\/\/image\.pollinations\.ai\/prompt"/,
    "confirms BASE_URL is a hardcoded string literal, not read from process.env — unlike minds.js's MINDS_API_BASE, " +
      "there is no environment variable that lets a test redirect this call to an unreachable host without editing " +
      "server/src/image.js itself, which is out of scope per this suite's own rule against modifying production code " +
      "to make a test pass. Real failure-injection for this provider is NOT_IMPLEMENTED; " +
      "mocked/image-provider-failure.test.js is the honest substitute (clearly labeled as mocked)."
  );
});

test("Microsoft Edge TTS (msedge-tts library) has no configurable endpoint — real failure injection is not possible without touching production code", () => {
  const voiceSrc = fs.readFileSync(require.resolve("../../src/voice.js"), "utf8");
  assert.ok(
    !/process\.env\.\w*(URL|ENDPOINT|HOST)/i.test(voiceSrc),
    "confirms voice.js exposes no env-configurable network endpoint (msedge-tts's connection target is internal to " +
      "that npm package, not something this app's code surfaces). Real failure-injection for this provider is " +
      "NOT_IMPLEMENTED; mocked/voice-provider-failure.test.js is the honest substitute (clearly labeled as mocked)."
  );
});

test("Minds IS env-configurable, confirming the asymmetry is real and provider-specific, not a missed opportunity applied inconsistently", () => {
  const mindsSrc = fs.readFileSync(require.resolve("../../src/minds.js"), "utf8");
  assert.match(
    mindsSrc,
    /process\.env\.MINDS_API_BASE/,
    "minds.js DOES read its base URL from an env var — this is exactly what external/minds-connection-failure.test.js " +
      "exploits for a real, unmodified-code failure test. The Pollinations/Edge TTS gap above is a genuine, " +
      "provider-specific limitation, not an inconsistency in this test suite's own effort."
  );
});
