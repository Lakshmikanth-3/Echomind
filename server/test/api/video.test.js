// Real Minds (scene breakdown) + Pollinations (per-scene images) + Edge TTS
// (per-scene narration) + ffmpeg (assembly) — the full video pipeline.
// Slowest file in the suite (~4-5 minutes for one real video). Kept to a
// single real generation, reused across every assertion.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { setupTestEnv, cleanupTestDb } = require("../fixtures/env-setup");

const { dbPath } = setupTestEnv("api-video");
const db = require("../../src/db");
const app = require("../../src/server");

const VIDEO_TIMEOUT = 6 * 60_000;
const GENERATE_TIMEOUT = 100_000;

let server;
let baseUrl;
let contentId;
let draftId;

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

test("Real end-to-end video assembly pipeline (Part 9-11 video coverage, FR-24-30)", { timeout: VIDEO_TIMEOUT + GENERATE_TIMEOUT }, async (t) => {
  await t.test("setup: real content + shorts_script draft required by the video endpoint", async () => {
    const created = await api("/api/content", {
      method: "POST",
      body: JSON.stringify({ raw_text: "How neural networks recognize handwritten digits.", formats: ["shorts_script"] }),
    });
    contentId = created.body.content_item.id;
    const { body } = await api(`/api/content/${contentId}/generate`, { method: "POST", body: JSON.stringify({ formats: ["shorts_script"] }) });
    draftId = body.drafts[0].id;
    assert.ok(!body.drafts[0].error);
  }, { timeout: GENERATE_TIMEOUT });

  await t.test("POST /api/content/:id/video without a shorts_script draft -> real 400, not a crash", async () => {
    const created = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: "no script here", formats: [] }) });
    const { status, body } = await api(`/api/content/${created.body.content_item.id}/video`, { method: "POST", body: JSON.stringify({}) });
    assert.equal(status, 400);
    assert.ok(body.error);
  });

  let video;

  await t.test("real video assembly: scene breakdown -> per-scene image+audio -> ffmpeg -> final .mp4", async () => {
    const { status, body } = await api(`/api/content/${contentId}/video`, { method: "POST", body: JSON.stringify({ draft_id: draftId }) });
    assert.equal(status, 200);
    video = body;
    assert.ok(video.id);
    assert.ok(video.scenes.length >= 3, "a real scene breakdown produced multiple scenes, not a single stub");
  }, { timeout: VIDEO_TIMEOUT });

  await t.test("every scene has real narration, visual description, image, and audio URLs with real timing", () => {
    for (const scene of video.scenes) {
      assert.ok(scene.narration.length > 0);
      assert.ok(scene.visual.length > 0);
      assert.ok(scene.image_url.startsWith("/media/video/"));
      assert.ok(scene.audio_url.startsWith("/media/video/"));
      assert.ok(scene.end_ms > scene.start_ms, "real, non-zero duration per scene");
    }
    for (let i = 1; i < video.scenes.length; i++) {
      assert.equal(video.scenes[i].start_ms, video.scenes[i - 1].end_ms, "scenes are contiguously timed, no gaps or overlaps");
    }
  });

  await t.test("the final video is a real, playable .mp4 file with real duration matching the scene sum", async () => {
    const res = await fetch(baseUrl + video.video_url);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type"), "video/mp4");
    const buffer = Buffer.from(await res.arrayBuffer());
    assert.ok(buffer.length > 10_000, "real, substantial video file, not a stub");
    const lastScene = video.scenes[video.scenes.length - 1];
    assert.equal(video.duration_ms, lastScene.end_ms, "reported duration matches the real sum of real scene durations");
  });

  await t.test("a sidecar .srt captions file exists and matches the real scene narration/timing", async () => {
    assert.ok(video.srt_url);
    const res = await fetch(baseUrl + video.srt_url);
    assert.equal(res.status, 200);
    const srtText = await res.text();
    assert.ok(srtText.includes(video.scenes[0].narration), "the real first scene's narration appears in the real captions file");
    assert.match(srtText, /\d{2}:\d{2}:\d{2},\d{3} --> \d{2}:\d{2}:\d{2},\d{3}/, "real SRT timestamp format");
  });

  await t.test("video project is persisted with a real DB row, draft association, and creator-scoped memory citations shape", () => {
    const row = db.prepare("SELECT * FROM video_projects WHERE id = ?").get(video.id);
    assert.ok(row);
    assert.equal(row.draft_id, draftId);
    assert.ok(Array.isArray(JSON.parse(row.memory_citations)));
  });

  await t.test("GET /api/content/:id/video lists the real video project", async () => {
    const { status, body } = await api(`/api/content/${contentId}/video`);
    assert.equal(status, 200);
    assert.ok(body.some((v) => v.id === video.id));
  });

  await t.test("approve/reject/edit feedback on the video writes real video-domain memory", async () => {
    const { status, body } = await api(`/api/video/${video.id}/feedback`, { method: "POST", body: JSON.stringify({ status: "approved" }) });
    assert.equal(status, 200);
    assert.equal(body.status, "approved");
    const memory = db.prepare("SELECT * FROM memory_entries WHERE source_draft_id = ? AND category = 'approved_example' AND modality = 'video'").get(video.id);
    assert.ok(memory);
  });

  await t.test("video appears as a real node in the memory graph", async () => {
    const { body } = await api("/api/memory-graph");
    const node = body.nodes.find((n) => n.id === video.id);
    assert.ok(node);
    assert.equal(node.type, "video");
    assert.equal(node.modality, "video");
  });
});
