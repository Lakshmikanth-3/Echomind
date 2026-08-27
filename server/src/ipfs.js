/**
 * IPFS integration via Pinata SDK.
 * All uploads are real — no local filesystem storage in production.
 * Env vars: PINATA_JWT, PINATA_GATEWAY
 */

const path = require('path');

const PINATA_JWT = process.env.PINATA_JWT;
const GATEWAY = process.env.PINATA_GATEWAY || 'https://gateway.pinata.cloud';

if (!PINATA_JWT) {
  console.warn('[ipfs] PINATA_JWT not set — IPFS operations will fail when called');
}

let pinata = null;
try {
  const { PinataSDK } = require('pinata');
  pinata = new PinataSDK({ pinataJwt: PINATA_JWT, pinataGateway: GATEWAY });
} catch (e) {
  console.warn('[ipfs] pinata package not available:', e.message);
}

/**
 * Pin a JSON object to IPFS.
 * @param {Object} obj - The JSON object to pin
 * @param {string} [name] - Optional name for the pin
 * @returns {Promise<{ipfsHash: string, url: string}>}
 */
async function pinJSON(obj, name = 'echomind-data') {
  if (!pinata) throw new Error('Pinata SDK not initialized — check PINATA_JWT');
  const result = await pinata.upload.json(obj, { metadata: { name } });
  return {
    ipfsHash: result.IpfsHash,
    url: `${GATEWAY}/ipfs/${result.IpfsHash}`
  };
}

/**
 * Pin a file buffer to IPFS.
 * @param {Buffer} buffer - File contents
 * @param {string} filename - Filename including extension
 * @param {string} [mimeType] - MIME type
 * @returns {Promise<{ipfsHash: string, url: string}>}
 */
async function pinFile(buffer, filename, mimeType = 'application/octet-stream') {
  if (!pinata) throw new Error('Pinata SDK not initialized — check PINATA_JWT');
  const blob = new Blob([buffer], { type: mimeType });
  const file = new File([blob], filename, { type: mimeType });
  const result = await pinata.upload.file(file, { metadata: { name: filename } });
  return {
    ipfsHash: result.IpfsHash,
    url: `${GATEWAY}/ipfs/${result.IpfsHash}`
  };
}

/**
 * Get a full gateway URL for an IPFS hash.
 * @param {string} hash - IPFS CID/hash
 * @returns {string}
 */
function getGatewayUrl(hash) {
  if (hash.startsWith('http')) return hash;
  return `${GATEWAY}/ipfs/${hash}`;
}

/**
 * Check if Pinata is configured.
 * @returns {boolean}
 */
function isPinataConfigured() {
  return !!(PINATA_JWT && pinata);
}

module.exports = { pinJSON, pinFile, getGatewayUrl, isPinataConfigured };
