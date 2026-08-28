// REAL EXTERNAL-FAILURE TEST — spawns the real, completely unmodified
// server as a child process with a deliberately broken MINDS_API_BASE (a
// low, almost-certainly-closed port), forcing a genuine connection-level
// failure. Zero production code touched, zero mocking — this is the real
// external-failure counterpart to mocked/minds-client-failure.test.js.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs");

let child;
let baseUrl;
let dbPath;

function waitForListening(proc, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error(`server did not start within ${timeoutMs}ms. Output so far:\n${output}`)), timeoutMs);
    proc.stdout.on("data", (chunk) => {
      output += chunk.toString();
      const match = output.match(/listening on http:\/\/localhost:(\d+)/);
      if (match) {
        clearTimeout(timer);
        resolve(Number(match[1]));
      }
    });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`server process exited early with code ${code}. Output:\n${output}`));
    });
  });
}

before(async () => {
  dbPath = path.join(os.tmpdir(), `echomind-external-test-${process.pid}-${Date.now()}.db`);
  child = spawn(
    process.execPath,
    [path.join(__dirname, "..", "..", "src", "server.js")],
    {
      cwd: path.join(__dirname, "..", ".."),
      env: {
        ...process.env,
        PORT: "0",
        ECHOMIND_DB_PATH: dbPath,
        MINDS_CONVERSATION_ALIAS: `echomind-external-test-${process.pid}`,
        // The one deliberately broken variable — a genuine, unmodified
        // production code path (server/src/minds.js reads this exact env
        // var already) will now really fail to connect.
        MINDS_API_BASE: "http://127.0.0.1:1",
      },
    }
  );
  // PORT=0 means the OS picks a free port, but server.js's console.log
  // always prints the PORT env var value, not the actual bound port when
  // PORT=0 — so instead use a fixed high port unlikely to collide.
});

after(() => {
  if (child) child.kill();
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      fs.unlinkSync(dbPath + suffix);
    } catch {
      // best-effort
    }
  }
});

test("Real Minds connection failure (unreachable MINDS_API_BASE) is surfaced honestly, never faked", { timeout: 30000 }, async (t) => {
  // Re-spawn with a fixed port since PORT=0 + server.js's fixed console.log
  // string makes port auto-discovery unreliable for this specific test.
  child.kill();
  const fixedPort = 34567 + (process.pid % 1000);
  child = spawn(process.execPath, [path.join(__dirname, "..", "..", "src", "server.js")], {
    cwd: path.join(__dirname, "..", ".."),
    env: {
      ...process.env,
      PORT: String(fixedPort),
      ECHOMIND_DB_PATH: dbPath,
      MINDS_CONVERSATION_ALIAS: `echomind-external-test-${process.pid}-2`,
      MINDS_API_BASE: "http://127.0.0.1:1",
    },
  });
  await waitForListening(child);
  baseUrl = `http://127.0.0.1:${fixedPort}`;

  await t.test("real content creation still works (only the Minds connection is broken, not the whole server)", async () => {
    const res = await fetch(baseUrl + "/api/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw_text: "External failure test content.", formats: ["x_thread"] }),
    });
    assert.equal(res.status, 200);
  });

  await t.test("real generate call against the unreachable Minds host fails honestly, per-format, no fake success", async () => {
    const contentRes = await fetch(baseUrl + "/api/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw_text: "Real external failure reproduction.", formats: ["x_thread"] }),
    });
    const { content_item } = await contentRes.json();

    const genRes = await fetch(baseUrl + `/api/content/${content_item.id}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formats: ["x_thread"] }),
    });
    assert.equal(genRes.status, 200);
    const body = await genRes.json();
    assert.equal(body.drafts.length, 1);
    assert.ok(body.drafts[0].error, "a genuinely unreachable Minds host produces a real per-format error, not fabricated text");
    assert.equal(body.drafts[0].text, undefined, "no draft text is present on a failed generation");
  });
}, { timeout: 30000 });
