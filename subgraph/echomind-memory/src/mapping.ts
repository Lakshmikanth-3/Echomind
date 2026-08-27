import { BigInt, Bytes } from '@graphprotocol/graph-ts';
import { CreatorRegistered } from '../generated/EchoMindRegistry/EchoMindRegistry';
import { MemoryAppended } from '../generated/MemoryEntryLog/MemoryEntryLog';
import { Creator, MemoryEntry } from '../generated/schema';

// Modality enum mapping (matches contract)
const MODALITY_NAMES: string[] = ['TEXT', 'VISUAL', 'VIDEO', 'VOICE'];
const CATEGORY_NAMES: string[] = [
  'TONE', 'BANNED_PHRASE', 'PREFERRED_STRUCTURE', 'APPROVED_EXAMPLE', 'REJECTED_EXAMPLE',
  'VISUAL_COLOR', 'VISUAL_TYPOGRAPHY', 'VISUAL_STYLE', 'VISUAL_COMPOSITION', 'VISUAL_ASPECT_RATIO',
  'VIDEO_EDITING_STYLE', 'VIDEO_HOOK_STYLE', 'VIDEO_CAPTION_STYLE', 'VIDEO_TRANSITION_STYLE',
  'VOICE_SELECTION', 'VOICE_SPEED', 'VOICE_TONE', 'VOICE_LANGUAGE'
];

export function handleCreatorRegistered(event: CreatorRegistered): void {
  let creator = new Creator(event.params.creator);
  creator.handle = event.params.handle;
  creator.platforms = [];
  creator.memoryVersion = BigInt.fromI32(0);
  creator.entryCount = BigInt.fromI32(0);
  creator.createdAt = event.params.timestamp;
  creator.updatedAt = event.params.timestamp;
  creator.save();
}

export function handleMemoryAppended(event: MemoryAppended): void {
  // Update creator
  let creator = Creator.load(event.params.creator);
  if (creator == null) {
    creator = new Creator(event.params.creator);
    creator.handle = '';
    creator.platforms = [];
    creator.entryCount = BigInt.fromI32(0);
    creator.createdAt = event.params.timestamp;
  }
  creator.memoryVersion = event.params.version;
  creator.entryCount = creator.entryCount.plus(BigInt.fromI32(1));
  creator.updatedAt = event.params.timestamp;
  creator.save();

  // Create memory entry
  let id = event.params.creator.toHexString() + '-' + event.params.version.toString();
  let entry = new MemoryEntry(id);
  entry.creator = event.params.creator;
  entry.version = event.params.version;

  let modalityIdx = event.params.modality as i32;
  if (modalityIdx >= 0 && modalityIdx < MODALITY_NAMES.length) {
    entry.modality = MODALITY_NAMES[modalityIdx];
  } else {
    entry.modality = 'UNKNOWN';
  }

  let categoryIdx = event.params.category as i32;
  if (categoryIdx >= 0 && categoryIdx < CATEGORY_NAMES.length) {
    entry.category = CATEGORY_NAMES[categoryIdx];
  } else {
    entry.category = 'UNKNOWN';
  }

  entry.format = null;
  entry.content = event.params.content;
  entry.sourceAssetId = null;
  entry.sourceAssetType = null;
  entry.createdAt = event.params.timestamp;
  entry.blockNumber = event.block.number;
  entry.transactionHash = event.transaction.hash;
  entry.save();
}
