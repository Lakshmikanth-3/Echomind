import { BigInt, Bytes } from '@graphprotocol/graph-ts';
import { FeedbackSubmitted } from '../generated/FeedbackRegistry/FeedbackRegistry';
import { Feedback } from '../generated/schema';

export function handleFeedbackSubmitted(event: FeedbackSubmitted): void {
  // Generate unique ID from transaction hash and log index
  let id = event.transaction.hash.toHexString() + '-' + event.logIndex.toString();
  let feedback = new Feedback(id);
  feedback.creator = event.params.creator;
  feedback.assetId = event.params.assetId;
  feedback.assetType = event.params.assetType;
  feedback.feedbackType = event.params.feedbackType;
  feedback.note = event.params.note;
  feedback.resultingMemoryEntryId = event.params.resultingMemoryEntryId;
  feedback.createdAt = event.params.timestamp;
  feedback.transactionHash = event.transaction.hash;
  feedback.save();
}
