/**
 * BullMQ job queue for async AI generation jobs.
 * Falls back to a simple in-process queue if Redis is unavailable.
 * Env vars: REDIS_URL (optional)
 */

const { randomUUID } = require('crypto');

// In-process job store (fallback + always used for status queries)
const jobs = new Map();

let Queue = null;
let Worker = null;
let queues = {};

try {
  const bullmq = require('bullmq');
  Queue = bullmq.Queue;
  Worker = bullmq.Worker;

  const redisUrl = process.env.REDIS_URL;
  if (redisUrl) {
    const IORedis = require('ioredis');
    const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    queues.text = new Queue('text-generation', { connection });
    queues.image = new Queue('image-generation', { connection });
    queues.voice = new Queue('voice-synthesis', { connection });
    queues.video = new Queue('video-assembly', { connection });
    console.log('[worker] BullMQ connected to Redis:', redisUrl);
  } else {
    console.log('[worker] No REDIS_URL — using in-process queue fallback');
  }
} catch (e) {
  console.warn('[worker] BullMQ not available, using in-process fallback:', e.message);
}

/**
 * Add a generation job to the queue.
 * @param {'TEXT_GENERATION'|'IMAGE_GENERATION'|'VOICE_SYNTHESIS'|'VIDEO_ASSEMBLY'} type
 * @param {Object} data - Job payload
 * @returns {string} jobId
 */
async function addJob(type, data) {
  const jobId = randomUUID();
  jobs.set(jobId, { id: jobId, type, data, status: 'waiting', result: null, error: null, createdAt: new Date().toISOString() });

  // Run in-process (async, non-blocking)
  setImmediate(() => processJob(jobId, type, data));

  return jobId;
}

/**
 * Get job status.
 */
function getJob(jobId) {
  return jobs.get(jobId) || null;
}

async function processJob(jobId, type, data) {
  jobs.get(jobId).status = 'active';
  jobs.get(jobId).startedAt = new Date().toISOString();

  try {
    let result;
    if (type === 'TEXT_GENERATION') {
      result = await runTextGeneration(data);
    } else if (type === 'IMAGE_GENERATION') {
      result = await runImageGeneration(data);
    } else if (type === 'VOICE_SYNTHESIS') {
      result = await runVoiceSynthesis(data);
    } else if (type === 'VIDEO_ASSEMBLY') {
      result = await runVideoAssembly(data);
    } else {
      throw new Error(`Unknown job type: ${type}`);
    }
    jobs.get(jobId).status = 'completed';
    jobs.get(jobId).result = result;
    jobs.get(jobId).completedAt = new Date().toISOString();
    console.log(`[worker] Job ${jobId} (${type}) completed`);
  } catch (err) {
    jobs.get(jobId).status = 'failed';
    jobs.get(jobId).error = err.message;
    jobs.get(jobId).failedAt = new Date().toISOString();
    console.error(`[worker] Job ${jobId} (${type}) FAILED:`, err.message);
  }
}

async function runTextGeneration(data) {
  const { askMind } = require('./minds');
  const { pinJSON, isPinataConfigured } = require('./ipfs');
  const chain = require('./chain');

  const { contentId, format, prompt, creatorAddress } = data;
  console.log(`[worker] TEXT_GENERATION for format=${format}`);

  const text = await askMind(process.env.MINDS_CONVERSATION_ALIAS || 'echomind-main', prompt);
  let ipfsResult = null;
  if (isPinataConfigured()) {
    ipfsResult = await pinJSON({ contentId, format, text, generatedAt: new Date().toISOString() }, `draft-${format}`);
  }
  if (chain.isDeployed() && ipfsResult && creatorAddress) {
    await chain.attestAsset('text', creatorAddress, contentId, 0, ipfsResult.ipfsHash, null, 'minds', 0, []);
  }
  return { text, ipfsHash: ipfsResult?.ipfsHash, ipfsUrl: ipfsResult?.url };
}

async function runImageGeneration(data) {
  const { generateImage } = require('./image');
  const { pinFile, isPinataConfigured } = require('./ipfs');
  const chain = require('./chain');

  const { prompt, aspectRatio, contentId, platform, creatorAddress } = data;
  console.log(`[worker] IMAGE_GENERATION for platform=${platform}`);

  const { buffer } = await generateImage(prompt, { aspectRatio: aspectRatio || '1:1' });
  let ipfsResult = null;
  if (isPinataConfigured()) {
    ipfsResult = await pinFile(buffer, `image-${Date.now()}.png`, 'image/png');
  }
  if (chain.isDeployed() && ipfsResult && creatorAddress) {
    await chain.attestAsset('image', creatorAddress, contentId, 0, ipfsResult.ipfsHash, null, 'pollinations', 0, []);
  }
  return { ipfsHash: ipfsResult?.ipfsHash, ipfsUrl: ipfsResult?.url };
}

async function runVoiceSynthesis(data) {
  const { synthesizeVoice } = require('./voice');
  const { pinFile, isPinataConfigured } = require('./ipfs');
  const chain = require('./chain');

  const { text, voiceId, contentId, creatorAddress } = data;
  console.log(`[worker] VOICE_SYNTHESIS`);

  const { buffer } = await synthesizeVoice(text, { voiceId });
  let ipfsResult = null;
  if (isPinataConfigured()) {
    ipfsResult = await pinFile(buffer, `audio-${Date.now()}.mp3`, 'audio/mpeg');
  }
  if (chain.isDeployed() && ipfsResult && creatorAddress) {
    await chain.attestAsset('audio', creatorAddress, contentId, 0, ipfsResult.ipfsHash, null, 'edge-tts', 0, []);
  }
  return { ipfsHash: ipfsResult?.ipfsHash, ipfsUrl: ipfsResult?.url };
}

async function runVideoAssembly(data) {
  // Not implemented: no ffmpeg pipeline is wired up. Per this project's
  // "never fake it" rule, this returns an explicit not-implemented status
  // rather than pretending to assemble a video — see README §16.
  return { status: 'not_implemented', message: 'Video assembly (ffmpeg) is not wired up yet — see README §16' };
}

module.exports = { addJob, getJob };
