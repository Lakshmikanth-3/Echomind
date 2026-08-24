const API_KEY = process.env.OPENROUTER_API_KEY;
const IMAGE_MODEL = process.env.OPENROUTER_IMAGE_MODEL || "bytedance-seed/seedream-5-0-lite";

if (!API_KEY) {
  throw new Error("OPENROUTER_API_KEY must be set in .env");
}

/**
 * Real image generation via OpenRouter's Images API. Returns the actual
 * generated image bytes plus the real per-call cost reported by the
 * provider (no estimation/guessing) so callers can persist real cost data.
 */
async function generateImage(prompt, { aspectRatio = "1:1", resolution = "2K" } = {}) {
  const res = await fetch("https://openrouter.ai/api/v1/images", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: IMAGE_MODEL,
      prompt,
      aspect_ratio: aspectRatio,
      resolution,
      n: 1,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`OpenRouter images API -> ${res.status}: ${body}`);
  }

  const json = await res.json();
  const item = json.data && json.data[0];
  if (!item || !item.b64_json) {
    throw new Error("OpenRouter images API returned no image data");
  }

  return {
    buffer: Buffer.from(item.b64_json, "base64"),
    mediaType: item.media_type || "image/png",
    costUsd: (json.usage && typeof json.usage.cost === "number") ? json.usage.cost : null,
    model: IMAGE_MODEL,
  };
}

module.exports = { generateImage, IMAGE_MODEL };
