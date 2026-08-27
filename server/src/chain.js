/**
 * ethers.js v6 on-chain interaction helpers.
 * Reads contract addresses from contracts/deployments/amoy.json (created after deploy).
 * If not deployed, all functions log a warning and return a stub response.
 * Env vars: POLYGON_AMOY_RPC, ORACLE_PRIVATE_KEY
 */

const path = require('path');
const fs = require('fs');

let ethers = null;
try {
  ethers = require('ethers');
} catch (e) {
  console.warn('[chain] ethers not installed:', e.message);
}

// Load deployed addresses
const DEPLOYMENTS_PATH = path.join(__dirname, '..', '..', 'contracts', 'deployments', 'amoy.json');
let deployments = null;
try {
  if (fs.existsSync(DEPLOYMENTS_PATH)) {
    deployments = JSON.parse(fs.readFileSync(DEPLOYMENTS_PATH, 'utf8'));
    console.log('[chain] Loaded contract deployments from', DEPLOYMENTS_PATH);
  } else {
    console.warn('[chain] No deployments/amoy.json found — chain operations will return not_deployed status');
  }
} catch (e) {
  console.warn('[chain] Failed to load deployments:', e.message);
}

// Minimal ABIs (only functions we call)
const MEMORY_LOG_ABI = [
  'function appendMemory(uint8 modality, uint8 category, string format, string content, uint256 sourceAssetId, string sourceAssetType) returns (uint256)'
];
const ATTESTATION_ABI = [
  'function attestAsset(uint8 assetType, address creator, uint256 contentItemId, uint256 campaignId, bytes32 assetHash, bytes32 metadataHash, string provider, uint256 costWei, uint256[] memoryCitations) returns (uint256)'
];
const CAMPAIGN_ABI = [
  'function updateAssetStatus(uint256 campaignId, uint256 assetIndex, uint8 newStatus, bytes32 assetHash)'
];
const FEEDBACK_ABI = [
  'function submitFeedback(uint256 assetId, uint8 assetType, string feedbackType, string note, uint256 resultingMemoryEntryId) returns (uint256)'
];
const REGISTRY_ABI = [
  'function creators(address) view returns (address owner, string handle, bytes32 visualIdentityHash, bytes32 voiceIdentityHash, uint256 createdAt, bool exists)',
  'function memoryVersion(address) view returns (uint256)',
  'function registerCreator(string handle, string[] platforms)'
];

function isDeployed() {
  return !!(ethers && deployments && deployments.contracts);
}

function getProvider() {
  if (!ethers) throw new Error('ethers not installed');
  const rpc = process.env.POLYGON_AMOY_RPC || 'https://rpc-amoy.polygon.technology';
  return new ethers.JsonRpcProvider(rpc);
}

function getOracleSigner() {
  const key = process.env.ORACLE_PRIVATE_KEY || process.env.DEPLOYER_KEY;
  if (!key) throw new Error('ORACLE_PRIVATE_KEY or DEPLOYER_KEY must be set in .env');
  return new ethers.Wallet(key, getProvider());
}

/**
 * Append a memory entry on-chain.
 */
async function appendMemory(modality, category, format, content, sourceAssetId, sourceAssetType) {
  if (!isDeployed()) return { status: 'not_deployed', message: 'Contracts not deployed' };
  const signer = getOracleSigner();
  const contract = new ethers.Contract(deployments.contracts.MemoryEntryLog, MEMORY_LOG_ABI, signer);
  const MODALITY_MAP = { text: 0, visual: 1, video: 2, voice: 3 };
  const CATEGORY_MAP = {
    tone: 0, banned_phrase: 1, preferred_structure: 2, approved_example: 3, rejected_example: 4,
    visual_color: 5, visual_typography: 6, visual_style: 7, visual_composition: 8, visual_aspect_ratio: 9,
    video_editing_style: 10, video_hook_style: 11, video_caption_style: 12, video_transition_style: 13,
    voice_selection: 14, voice_speed: 15, voice_tone: 16, voice_language: 17
  };
  const tx = await contract.appendMemory(
    MODALITY_MAP[modality] ?? 0,
    CATEGORY_MAP[category] ?? 0,
    format || '',
    content,
    sourceAssetId || 0,
    sourceAssetType || ''
  );
  const receipt = await tx.wait();
  return { txHash: receipt.hash, status: 'confirmed' };
}

/**
 * Attest an asset on-chain.
 */
async function attestAsset(assetType, creatorAddress, contentItemId, campaignId, ipfsHash, metadataHash, provider, costUsd, citations) {
  if (!isDeployed()) return { status: 'not_deployed', message: 'Contracts not deployed' };
  const signer = getOracleSigner();
  const contract = new ethers.Contract(deployments.contracts.AssetAttestation, ATTESTATION_ABI, signer);
  const ASSET_TYPE_MAP = { text: 0, image: 1, video: 2, audio: 3 };
  const assetHash = ethers.keccak256(ethers.toUtf8Bytes(ipfsHash));
  const metaHash = metadataHash ? ethers.keccak256(ethers.toUtf8Bytes(metadataHash)) : ethers.ZeroHash;
  const costWei = ethers.parseUnits(String(costUsd || '0'), 18);
  const tx = await contract.attestAsset(
    ASSET_TYPE_MAP[assetType] ?? 0,
    creatorAddress,
    contentItemId || 0,
    campaignId || 0,
    assetHash,
    metaHash,
    provider,
    costWei,
    citations || []
  );
  const receipt = await tx.wait();
  return { txHash: receipt.hash, attestationId: null, status: 'confirmed' };
}

/**
 * Get creator info from chain.
 */
async function getCreator(address) {
  if (!isDeployed()) return { status: 'not_deployed' };
  const provider = getProvider();
  const contract = new ethers.Contract(deployments.contracts.EchoMindRegistry, REGISTRY_ABI, provider);
  const creator = await contract.creators(address);
  return { exists: creator.exists, handle: creator.handle, createdAt: creator.createdAt.toString() };
}

module.exports = { appendMemory, attestAsset, getCreator, isDeployed, deployments };
