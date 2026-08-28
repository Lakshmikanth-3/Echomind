// Real video assembly: script -> scene breakdown (LLM) -> per-scene image +
// narration (reused image/voice providers) -> ffmpeg per-scene clip -> concat
// into a final .mp4, with a sidecar .srt built from real per-scene audio
// durations. This is "AI-assembled video" (script + AI images + AI voice,
// programmatically edited) — not a generative-video model — see README §16.
const { execFile } = require("child_process");
const { promisify } = require("util");
const fs = require("fs");
const path = require("path");
const execFileAsync = promisify(execFile);

const SCENE_WIDTH = 576;
const SCENE_HEIGHT = 1024;

async function breakIntoScenes(askMindFn, alias, scriptText) {
  const prompt = `You are breaking a short-form video script into scenes for real video assembly (not a hypothetical).

Given the script below, break it into a JSON array of scenes: one hook (opening scene), 3 to 6 body scenes, and one closing scene. Each scene must have:
- "narration": the exact spoken text for that scene (a short segment of the script — not the whole script, not a summary)
- "visual": a concrete, concise description (under 25 words) of what should be shown on screen for that scene — real, specific imagery pulled from the script's content, not generic stock suggestions

Return ONLY a JSON array, no prose, no markdown code fences. Example shape:
[{"narration": "...", "visual": "..."}, {"narration": "...", "visual": "..."}]

Script:
"""
${scriptText}
"""`;
  const reply = await askMindFn(alias, prompt);
  return parseScenesJson(reply);
}

function parseScenesJson(reply) {
  const cleaned = reply.replace(/```json|```/g, "").trim();
  const match = cleaned.match(/\[[\s\S]*\]/);
  const jsonStr = match ? match[0] : cleaned;
  let scenes;
  try {
    scenes = JSON.parse(jsonStr);
  } catch (err) {
    throw new Error(`scene breakdown did not return valid JSON: ${err.message}`);
  }
  if (!Array.isArray(scenes) || !scenes.length) {
    throw new Error("scene breakdown returned no scenes");
  }
  return scenes
    .map((s) => ({ narration: String(s.narration || "").trim(), visual: String(s.visual || "").trim() }))
    .filter((s) => s.narration && s.visual);
}

async function getAudioDurationMs(filePath) {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  const seconds = parseFloat(stdout.trim());
  if (!Number.isFinite(seconds)) throw new Error(`ffprobe returned no duration for ${filePath}`);
  return Math.round(seconds * 1000);
}

// Still image + narration audio -> one scene clip, image held for exactly the
// audio's real duration (measured via ffprobe, not estimated).
async function buildSceneClip({ imagePath, audioPath, outPath }) {
  await execFileAsync("ffmpeg", [
    "-y",
    "-loop", "1",
    "-i", imagePath,
    "-i", audioPath,
    "-c:v", "libx264",
    "-tune", "stillimage",
    "-c:a", "aac",
    "-b:a", "128k",
    "-pix_fmt", "yuv420p",
    "-vf", `scale=${SCENE_WIDTH}:${SCENE_HEIGHT}:force_original_aspect_ratio=decrease,pad=${SCENE_WIDTH}:${SCENE_HEIGHT}:(ow-iw)/2:(oh-ih)/2`,
    "-shortest",
    outPath,
  ]);
  return getAudioDurationMs(audioPath);
}

async function concatClips(clipPaths, outPath) {
  const listPath = outPath.replace(/\.mp4$/, ".txt");
  const listContent = clipPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n");
  fs.writeFileSync(listPath, listContent);
  try {
    await execFileAsync("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", listPath, "-c", "copy", outPath]);
  } finally {
    fs.unlinkSync(listPath);
  }
}

function msToSrtTime(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const msRem = ms % 1000;
  const pad = (n, len = 2) => String(n).padStart(len, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(msRem, 3)}`;
}

// scenes: [{ narration, startMs, endMs }]
function buildSrt(scenes) {
  return scenes
    .map((s, i) => `${i + 1}\n${msToSrtTime(s.startMs)} --> ${msToSrtTime(s.endMs)}\n${s.narration}\n`)
    .join("\n");
}

module.exports = { breakIntoScenes, buildSceneClip, concatClips, buildSrt, getAudioDurationMs, SCENE_WIDTH, SCENE_HEIGHT };
