// Free, no-API-key text-to-speech via Microsoft Edge's Read Aloud service
// (msedge-tts). Chosen after the ElevenLabs free tier got account-blocked
// ("unusual activity" — a common false-positive when called from a shared/
// datacenter IP like a cloud dev sandbox) with no budget to upgrade. Returns
// real synthesized audio bytes from a real network call, same contract as
// the ElevenLabs path it replaces.
const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");

const DEFAULT_VOICE_ID = process.env.EDGE_TTS_VOICE_ID || "en-US-GuyNeural";

async function synthesizeVoice(text, { voiceId = DEFAULT_VOICE_ID } = {}) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = await tts.toStream(text);

  const buffer = await new Promise((resolve, reject) => {
    const chunks = [];
    audioStream.on("data", (chunk) => chunks.push(chunk));
    audioStream.on("end", () => resolve(Buffer.concat(chunks)));
    audioStream.on("error", reject);
  });

  if (!buffer.length) {
    throw new Error("Edge TTS returned no audio data");
  }

  return {
    buffer,
    mediaType: "audio/mpeg",
    voiceId,
    model: "edge-tts",
  };
}

/**
 * List available voices — used so the UI never has to hardcode a voice list.
 */
async function listVoices() {
  const tts = new MsEdgeTTS();
  return tts.getVoices();
}

module.exports = { synthesizeVoice, listVoices, DEFAULT_VOICE_ID };
