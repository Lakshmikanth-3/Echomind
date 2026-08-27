// Free, no-API-key image generation via Pollinations.ai. Chosen after the
// OpenRouter account (bytedance-seed/seedream-5-0-lite, $0.035/image) hit a
// real 402 Insufficient credits with no budget available to fund it. Returns
// real generated image bytes from a real HTTP call — same as the OpenRouter
// path it replaces, just against a provider with no cost/key requirement.
const BASE_URL = "https://image.pollinations.ai/prompt";
const MODEL = process.env.POLLINATIONS_MODEL || "flux";

// Pollinations takes the prompt in the URL path, so unlike a JSON request
// body, prompt length is constrained by max URL length — keep it well under
// typical server/proxy limits (~2000 chars).
const MAX_PROMPT_CHARS = 800;

const ASPECT_RATIO_DIMENSIONS = {
  "16:9": [1024, 576],
  "9:16": [576, 1024],
  "1:1": [1024, 1024],
  "4:5": [896, 1120],
};

async function generateImage(prompt, { aspectRatio = "1:1" } = {}) {
  const [width, height] = ASPECT_RATIO_DIMENSIONS[aspectRatio] || ASPECT_RATIO_DIMENSIONS["1:1"];
  const truncatedPrompt = prompt.length > MAX_PROMPT_CHARS ? prompt.slice(0, MAX_PROMPT_CHARS) : prompt;
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const url = `${BASE_URL}/${encodeURIComponent(truncatedPrompt)}?width=${width}&height=${height}&model=${MODEL}&seed=${seed}&nologo=true`;

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Pollinations image API -> ${res.status}: ${body.slice(0, 300)}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (!buffer.length) {
    throw new Error("Pollinations image API returned no image data");
  }

  return {
    buffer,
    mediaType: res.headers.get("content-type") || "image/jpeg",
    costUsd: 0,
    model: `pollinations/${MODEL}`,
  };
}

module.exports = { generateImage, IMAGE_MODEL: MODEL };
