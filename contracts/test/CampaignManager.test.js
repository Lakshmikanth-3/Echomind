const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CampaignManager", function () {
  let campaignMgr;
  let alice, bob;

  const AssetType = { TEXT: 0, IMAGE: 1, VIDEO: 2, AUDIO: 3 };
  const AssetStatus = {
    PENDING: 0, GENERATING: 1, READY: 2,
    APPROVED: 3, REJECTED: 4, FAILED: 5, PUBLISHED: 6,
  };
  const CampaignStatus = { OPEN: 0, COMPLETE: 1 };

  const sampleAsset = (platform = "x", type = AssetType.TEXT) => ({
    platform,
    outputType: type,
    status: AssetStatus.PENDING,
    assetId: 0,
    assetHash: ethers.ZeroHash,
  });

  beforeEach(async function () {
    [, alice, bob] = await ethers.getSigners();
    const CampaignManager = await ethers.getContractFactory("CampaignManager");
    campaignMgr = await CampaignManager.deploy();
  });

  // ─── createCampaign ───────────────────────────────────────────────────────

  describe("createCampaign", function () {
    it("creates a campaign and emits CampaignCreated", async function () {
      const assets = [sampleAsset("x"), sampleAsset("instagram", AssetType.IMAGE)];
      await expect(campaignMgr.connect(alice).createCampaign(0, assets))
        .to.emit(campaignMgr, "CampaignCreated")
        .withArgs(0, 0, alice.address, 2);
    });

    it("reverts with empty assets array", async function () {
      await expect(
        campaignMgr.connect(alice).createCampaign(0, [])
      ).to.be.revertedWith("Need at least one asset");
    });

    it("stores campaign fields correctly", async function () {
      await campaignMgr.connect(alice).createCampaign(7, [sampleAsset()]);
      const c = await campaignMgr.campaigns(0);
      expect(c.contentItemId).to.equal(7);
      expect(c.creator).to.equal(alice.address);
      expect(c.status).to.equal(CampaignStatus.OPEN);
    });

    it("stores all planned assets", async function () {
      const assets = [
        sampleAsset("x", AssetType.TEXT),
        sampleAsset("instagram", AssetType.IMAGE),
        sampleAsset("youtube", AssetType.VIDEO),
      ];
      await campaignMgr.connect(alice).createCampaign(1, assets);
      const stored = await campaignMgr.getCampaignAssets(0);
      expect(stored.length).to.equal(3);
      expect(stored[0].platform).to.equal("x");
      expect(stored[1].platform).to.equal("instagram");
      expect(stored[2].platform).to.equal("youtube");
    });

    it("tracks campaigns per creator", async function () {
      await campaignMgr.connect(alice).createCampaign(0, [sampleAsset()]);
      await campaignMgr.connect(alice).createCampaign(1, [sampleAsset()]);
      const campaigns = await campaignMgr.getCreatorCampaigns(alice.address);
      expect(campaigns.length).to.equal(2);
      expect(campaigns[0]).to.equal(0);
      expect(campaigns[1]).to.equal(1);
    });

    it("increments campaignCounter globally", async function () {
      await campaignMgr.connect(alice).createCampaign(0, [sampleAsset()]);
      await campaignMgr.connect(bob).createCampaign(0, [sampleAsset()]);
      expect(await campaignMgr.campaignCounter()).to.equal(2);
    });
  });

  // ─── updateAssetStatus ────────────────────────────────────────────────────

  describe("updateAssetStatus", function () {
    beforeEach(async function () {
      await campaignMgr.connect(alice).createCampaign(0, [
        sampleAsset("x"), sampleAsset("instagram"),
      ]);
    });

    it("updates asset status and emits AssetStatusUpdated", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("QmAsset"));
      await expect(
        campaignMgr.connect(alice).updateAssetStatus(0, 0, AssetStatus.READY, hash)
      )
        .to.emit(campaignMgr, "AssetStatusUpdated")
        .withArgs(0, 0, AssetStatus.READY, hash);

      const assets = await campaignMgr.getCampaignAssets(0);
      expect(assets[0].status).to.equal(AssetStatus.READY);
      expect(assets[0].assetHash).to.equal(hash);
    });

    it("updates lastTouchedAt on status change", async function () {
      const before = (await campaignMgr.campaigns(0)).lastTouchedAt;
      await campaignMgr.connect(alice).updateAssetStatus(0, 0, AssetStatus.GENERATING, ethers.ZeroHash);
      const after = (await campaignMgr.campaigns(0)).lastTouchedAt;
      expect(after).to.be.gte(before);
    });

    it("reverts if called by non-creator", async function () {
      await expect(
        campaignMgr.connect(bob).updateAssetStatus(0, 0, AssetStatus.READY, ethers.ZeroHash)
      ).to.be.revertedWith("Not campaign creator");
    });

    it("reverts on invalid asset index", async function () {
      await expect(
        campaignMgr.connect(alice).updateAssetStatus(0, 99, AssetStatus.READY, ethers.ZeroHash)
      ).to.be.revertedWith("Invalid asset index");
    });

    it("auto-completes campaign when all assets APPROVED", async function () {
      await campaignMgr.connect(alice).updateAssetStatus(0, 0, AssetStatus.APPROVED, ethers.ZeroHash);

      // Campaign still OPEN (second asset not approved)
      expect((await campaignMgr.campaigns(0)).status).to.equal(CampaignStatus.OPEN);

      await expect(
        campaignMgr.connect(alice).updateAssetStatus(0, 1, AssetStatus.APPROVED, ethers.ZeroHash)
      ).to.emit(campaignMgr, "CampaignCompleted").withArgs(0);

      expect((await campaignMgr.campaigns(0)).status).to.equal(CampaignStatus.COMPLETE);
    });

    it("does not auto-complete if one asset is REJECTED", async function () {
      await campaignMgr.connect(alice).updateAssetStatus(0, 0, AssetStatus.APPROVED, ethers.ZeroHash);
      await campaignMgr.connect(alice).updateAssetStatus(0, 1, AssetStatus.REJECTED, ethers.ZeroHash);
      expect((await campaignMgr.campaigns(0)).status).to.equal(CampaignStatus.OPEN);
    });
  });
});
