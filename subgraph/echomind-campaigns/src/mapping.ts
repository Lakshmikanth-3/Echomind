import { BigInt, Bytes } from '@graphprotocol/graph-ts';
import {
  CampaignCreated,
  AssetStatusUpdated,
  CampaignCompleted
} from '../generated/CampaignManager/CampaignManager';
import { Campaign, CampaignAsset } from '../generated/schema';

export function handleCampaignCreated(event: CampaignCreated): void {
  let campaignId = event.params.campaignId.toString();
  let campaign = new Campaign(campaignId);
  campaign.creator = event.params.creator;
  campaign.contentItemId = event.params.contentItemId;
  campaign.status = 'OPEN';
  campaign.createdAt = event.params.timestamp;
  campaign.lastTouchedAt = event.params.timestamp;
  campaign.save();
}

export function handleAssetStatusUpdated(event: AssetStatusUpdated): void {
  let campaignId = event.params.campaignId.toString();
  let campaign = Campaign.load(campaignId);
  if (campaign != null) {
    campaign.lastTouchedAt = event.params.timestamp;
    campaign.save();
  }

  let assetId = campaignId + '-' + event.params.assetIndex.toString();
  let asset = CampaignAsset.load(assetId);
  if (asset == null) {
    asset = new CampaignAsset(assetId);
    asset.campaign = campaignId;
    asset.assetIndex = event.params.assetIndex;
  }

  asset.platform = event.params.platform;
  asset.outputType = event.params.outputType;
  asset.status = event.params.status;
  asset.assetId = event.params.assetId;
  asset.assetHash = event.params.assetHash;
  asset.updatedAt = event.params.timestamp;
  asset.save();
}

export function handleCampaignCompleted(event: CampaignCompleted): void {
  let campaignId = event.params.campaignId.toString();
  let campaign = Campaign.load(campaignId);
  if (campaign != null) {
    campaign.status = 'COMPLETE';
    campaign.lastTouchedAt = event.params.timestamp;
    campaign.save();
  }
}
