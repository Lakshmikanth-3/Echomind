// Local, non-network content generators used ONLY as an explicit, opt-in
// fallback (source='local_fallback' in the DB) when the caller sets
// allowLocalFallback: true on a generate/images/voice/video request --
// never silently substituted for real provider output. Every asset produced
// here is built deterministically from the real source text/prompt, not
// random placeholder data, so downstream stages still have genuine input.

function splitSentences(text) {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter(Boolean);
}

function extractKeywords(text, max = 4) {
  const stop = new Set(["that", "this", "with", "from", "have", "must", "before", "however", "developers", "their", "which", "there", "about"]);
  const words = text.toLowerCase().match(/[a-z][a-z-]{3,}/g) || [];
  const seen = new Set();
  const out = [];
  for (const w of words) {
    const clean = w.replace(/-/g, "");
    if (stop.has(clean) || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

function generateLocalFallbackText(sourceText, format, memory = { tone: [] }) {
  const sentences = splitSentences(sourceText);
  const tone = (memory.tone || []).map((t) => t.content).join("; ");
  const hashtags = extractKeywords(sourceText).map((w) => `#${w}`);

  if (format === "x_thread") {
    const chunks = sentences.length ? sentences : [sourceText];
    return chunks.slice(0, 6).map((s, i) => `${i + 1}/ ${s}`).join("\n\n");
  }
  if (format === "instagram") {
    const body = sentences.slice(0, 2).join(" ") || sourceText.slice(0, 200);
    return `${body}\n\n${hashtags.join(" ")}`.trim();
  }
  if (format === "linkedin") {
    const hook = sentences[0] || sourceText.slice(0, 120);
    const rest = sentences.slice(1, 4).join(" ");
    return [hook, "", rest, "", tone ? `(${tone})` : ""].filter(Boolean).join("\n");
  }
  if (format === "shorts_script") {
    const beats = (sentences.length ? sentences : [sourceText]).slice(0, 5);
    return beats.map((s, i) => `SCENE ${i + 1}: ${s}`).join("\n\n");
  }
  return sentences.join(" ").slice(0, 500);
}

// Deterministic pastel color from the prompt text, so different content
// visibly produces different placeholder art instead of one static image.
// Deterministic RGB (not CSS hsl) since the PNG encoder below writes raw
// pixel bytes directly -- needs numeric channels, not a CSS color string.
function colorFromTextRGB(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  const hue = (hash % 360) / 360;
  const s = 0.5;
  const l = 0.45;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue * 6) % 2) - 1));
  const m = l - c / 2;
  let r1, g1, b1;
  if (hue < 1 / 6) [r1, g1, b1] = [c, x, 0];
  else if (hue < 2 / 6) [r1, g1, b1] = [x, c, 0];
  else if (hue < 3 / 6) [r1, g1, b1] = [0, c, x];
  else if (hue < 4 / 6) [r1, g1, b1] = [0, x, c];
  else if (hue < 5 / 6) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255)];
}

const ASPECT_DIMENSIONS = {
  "1:1": [1080, 1080],
  "4:5": [1080, 1350],
  "16:9": [1280, 720],
  "9:16": [720, 1280],
};

// Minimal, dependency-free PNG encoder (raw RGB scanlines -> zlib deflate ->
// PNG chunks). Used instead of SVG because ffmpeg (the video-assembly step)
// can't decode SVG without librsvg, which most ffmpeg builds don't include --
// SVG output here previously produced corrupted video frames.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function generateLocalFallbackImage(prompt, aspectRatio = "1:1") {
  const zlib = require("zlib");
  const [w, h] = ASPECT_DIMENSIONS[aspectRatio] || ASPECT_DIMENSIONS["1:1"];
  const [r, g, b] = colorFromTextRGB(prompt);
  // Simple vertical gradient (base color -> slightly darker) so the frame
  // isn't a completely flat/dead-looking placeholder.
  const stride = w * 3 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0; // PNG filter type: none
    const shade = 1 - (y / h) * 0.35;
    const rr = Math.round(r * shade);
    const gg = Math.round(g * shade);
    const bb = Math.round(b * shade);
    for (let x = 0; x < w; x++) {
      const off = y * stride + 1 + x * 3;
      raw[off] = rr;
      raw[off + 1] = gg;
      raw[off + 2] = bb;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const png = Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  return { buffer: png, mediaType: "image/png" };
}

// Minimal, dependency-free PCM WAV encoder: a short sequence of tones whose
// total duration approximates real speech pacing (~150 words/min) for the
// given text, so downstream video-assembly duration math still lines up
// with something realistic.
function generateLocalFallbackAudio(text) {
  const sampleRate = 22050;
  const words = (text.match(/\S+/g) || []).length || 1;
  const seconds = Math.max(1, Math.min(30, words / 2.5));
  const numSamples = Math.floor(sampleRate * seconds);
  const pcm = Buffer.alloc(numSamples * 2);
  const toneHz = 220;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const envelope = 0.15 * Math.sin((Math.PI * (i % (sampleRate * 0.4))) / (sampleRate * 0.4));
    const sample = envelope * Math.sin(2 * Math.PI * toneHz * t);
    pcm.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sample * 32767))), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return { buffer: Buffer.concat([header, pcm]), mediaType: "audio/wav", durationMs: Math.round(seconds * 1000) };
}

function breakIntoScenesLocal(scriptText) {
  const lines = scriptText
    .split("\n")
    .map((l) => l.replace(/^SCENE\s*\d+:\s*/i, "").trim())
    .filter(Boolean);
  const scenes = lines.length ? lines : splitSentences(scriptText);
  return scenes.slice(0, 6).map((narration, i) => ({ index: i, narration, visual: narration }));
}

module.exports = {
  generateLocalFallbackText,
  generateLocalFallbackImage,
  generateLocalFallbackAudio,
  breakIntoScenesLocal,
};
