const API_KEY = process.env.ELEVENLABS_API_KEY;
const DEFAULT_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";
const MODEL_ID = process.env.ELEVENLABS_MODEL_ID || "eleven_multilingual_v2";

if (!API_KEY) {
  throw new Error("ELEVENLABS_API_KEY must be set in .env");
}

/**
 * Real text-to-speech via ElevenLabs. Returns the actual generated audio
 * bytes (mp3) — no estimation, no cached/canned audio.
 */
async function synthesizeVoice(text, { voiceId = DEFAULT_VOICE_ID, stability = 0.5, similarityBoost = 0.75 } = {}) {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: {
      "xi-api-key": API_KEY,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text,
      model_id: MODEL_ID,
      voice_settings: {
        stability,
        similarity_boost: similarityBoost,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`ElevenLabs TTS -> ${res.status}: ${body}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    mediaType: "audio/mpeg",
    voiceId,
    model: MODEL_ID,
  };
}

/**
 * List available voices — used so the UI never has to hardcode a voice list.
 */
async function listVoices() {
  const res = await fetch("https://api.elevenlabs.io/v1/voices", {
    headers: { "xi-api-key": API_KEY },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`ElevenLabs voices API -> ${res.status}: ${body}`);
  }
  const json = await res.json();
  return json.voices || [];
}

module.exports = { synthesizeVoice, listVoices, DEFAULT_VOICE_ID };
