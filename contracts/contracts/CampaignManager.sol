// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title CampaignManager
/// @notice Multi-asset content campaigns with a strict state machine per asset.
///         A campaign tracks every planned output (text, image, video, audio) for
///         one piece of source content across one or more platforms.
contract CampaignManager is ReentrancyGuard {
    // ─── Enums ────────────────────────────────────────────────────────────────

    enum AssetType {
        TEXT,  // 0
        IMAGE, // 1
        VIDEO, // 2
        AUDIO  // 3
    }

    enum AssetStatus {
        PENDING,    // 0 – queued, not yet started
        GENERATING, // 1 – off-chain job running
        READY,      // 2 – asset available, awaiting creator review
        APPROVED,   // 3 – creator approved
        REJECTED,   // 4 – creator rejected (off-chain worker may retry)
        FAILED,     // 5 – generation failed permanently
        PUBLISHED   // 6 – pushed to platform
    }

    enum CampaignStatus {
        OPEN,    // 0 – active
        COMPLETE // 1 – all assets APPROVED
    }

    // ─── Types ────────────────────────────────────────────────────────────────

    struct PlannedAsset {
        string platform;      // "x" | "instagram" | "linkedin" | "youtube"
        AssetType outputType;
        AssetStatus status;
        uint256 assetId;      // AssetAttestation ID once generated
        bytes32 assetHash;    // IPFS hash once generated
    }

    struct Campaign {
        uint256 id;
        uint256 contentItemId;
        address creator;
        CampaignStatus status;
        uint256 lastTouchedAt;
        uint256 createdAt;
    }

    // ─── State ────────────────────────────────────────────────────────────────

    mapping(uint256 => Campaign) public campaigns;
    mapping(uint256 => PlannedAsset[]) public campaignAssets;
    mapping(address => uint256[]) public creatorCampaigns;
    uint256 public campaignCounter;

    // ─── Events ───────────────────────────────────────────────────────────────

    event CampaignCreated(
        uint256 indexed campaignId,
        uint256 indexed contentItemId,
        address indexed creator,
        uint256 assetCount
    );
    event AssetStatusUpdated(
        uint256 indexed campaignId,
        uint256 indexed assetIndex,
        AssetStatus newStatus,
        bytes32 assetHash
    );
    event CampaignCompleted(uint256 indexed campaignId);

    // ─── External ─────────────────────────────────────────────────────────────

    /// @notice Create a new campaign. Every planned asset starts PENDING.
    /// @param contentItemId  The NFT token ID of the source ContentItemNFT
    /// @param assets         Array of planned assets to generate
    /// @return campaignId    Newly created campaign ID
    function createCampaign(
        uint256 contentItemId,
        PlannedAsset[] calldata assets
    ) external returns (uint256 campaignId) {
        require(assets.length > 0, "Need at least one asset");

        campaignId = campaignCounter++;
        campaigns[campaignId] = Campaign({
            id: campaignId,
            contentItemId: contentItemId,
            creator: msg.sender,
            status: CampaignStatus.OPEN,
            lastTouchedAt: block.timestamp,
            createdAt: block.timestamp
        });

        for (uint256 i = 0; i < assets.length; i++) {
            campaignAssets[campaignId].push(assets[i]);
        }

        creatorCampaigns[msg.sender].push(campaignId);
        emit CampaignCreated(campaignId, contentItemId, msg.sender, assets.length);
    }

    /// @notice Update one asset's status. Only the campaign creator may call this.
    function updateAssetStatus(
        uint256 campaignId,
        uint256 assetIndex,
        AssetStatus newStatus,
        bytes32 assetHash
    ) external {
        Campaign storage campaign = campaigns[campaignId];
        require(campaign.creator == msg.sender, "Not campaign creator");
        require(assetIndex < campaignAssets[campaignId].length, "Invalid asset index");

        PlannedAsset storage asset = campaignAssets[campaignId][assetIndex];
        asset.status = newStatus;
        if (assetHash != bytes32(0)) asset.assetHash = assetHash;
        campaign.lastTouchedAt = block.timestamp;

        emit AssetStatusUpdated(campaignId, assetIndex, newStatus, assetHash);

        // Auto-complete when every asset is APPROVED
        PlannedAsset[] storage assets = campaignAssets[campaignId];
        bool allApproved = true;
        for (uint256 i = 0; i < assets.length; i++) {
            if (assets[i].status != AssetStatus.APPROVED) {
                allApproved = false;
                break;
            }
        }
        if (allApproved) {
            campaign.status = CampaignStatus.COMPLETE;
            emit CampaignCompleted(campaignId);
        }
    }

    // ─── Views ────────────────────────────────────────────────────────────────

    function getCampaignAssets(
        uint256 campaignId
    ) external view returns (PlannedAsset[] memory) {
        return campaignAssets[campaignId];
    }

    function getCreatorCampaigns(
        address creator
    ) external view returns (uint256[] memory) {
        return creatorCampaigns[creator];
    }

    function getCampaignAssetCount(
        uint256 campaignId
    ) external view returns (uint256) {
        return campaignAssets[campaignId].length;
    }
}
