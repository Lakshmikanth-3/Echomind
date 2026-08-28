// Shared test-DB isolation bootstrap. Must be called at the very top of a
// test file, BEFORE requiring ../../src/db or ../../src/server, since both
// read process.env.ECHOMIND_DB_PATH / MINDS_CONVERSATION_ALIAS at module
// load time. Node's test runner isolates each *.test.js file into its own
// process, so per-file env vars never leak between files.
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs");

function setupTestEnv(label) {
  const runId = `${label}-${process.pid}-${Date.now()}`;
  const dbPath = path.join(os.tmpdir(), `echomind-test-${runId}.db`);
  process.env.ECHOMIND_DB_PATH = dbPath;
  process.env.MINDS_CONVERSATION_ALIAS = `echomind-test-${runId}`;
  return { dbPath, runId };
}

function cleanupTestDb(dbPath) {
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      fs.unlinkSync(dbPath + suffix);
    } catch {
      // best-effort; ignore if the OS still holds a lock
    }
  }
}

module.exports = { setupTestEnv, cleanupTestDb };
