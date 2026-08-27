const { expect } = require("chai");
const { ethers } = require("hardhat");

/// @dev End-to-end pipeline test:
/// Register → Mint NFT → Append memory → Create campaign → Update asset status
/// → Attest asset → Submit feedback → Request generation → Fulfill generation
describe("FullPipeline", function () {
  let registry, contentNFT, memoryLog, campaignMgr, attestation, feedback, oracle;
  let deployer, creator, oracleSigner;

  const AssetType = { TEXT: 0, IMAGE: 1, VIDEO: 2, AUDIO: 3 };
  const AssetStatus = { PENDING: 0, GENERATING: 1, READY: 2, APPROVED: 3 };
  const Modality = { TEXT: 0, VISUAL: 1, VIDEO: 2, VOICE: 3 };
  const Category = { TONE: 0, APPROVED_EXAMPLE: 3 };

  beforeEach(async function () {
    [deployer, creator, oracleSigner] = await ethers.getSigners();

    registry    = await (await ethers.getContractFactory("EchoMindRegistry")).deploy();
    contentNFT  = await (await ethers.getContractFactory("ContentItemNFT")).deploy();
    memoryLog   = await (await ethers.getContractFactory("MemoryEntryLog")).deploy();
    campaignMgr = await (await ethers.getContractFactory("CampaignManager")).deploy();
    attestation = await (await ethers.getContractFactory("AssetAttestation")).deploy(oracleSigner.address);
    feedback    = await (await ethers.getContractFactory("FeedbackRegistry")).deploy();
    oracle      = await (await ethers.getContractFactory("GenerationOracle")).deploy(oracleSigner.address);
  });

  it("runs the full EchoMind pipeline end-to-end", async function () {
    // ── 1. Register creator ──────────────────────────────────────────────────
    await registry.connect(creator).registerCreator("@testcreator", ["x", "instagram"]);
    expect(await registry.isRegistered(creator.address)).to.be.true;

    // ── 2. Update identity hashes ────────────────────────────────────────────
    const visualHash = ethers.keccak256(ethers.toUtf8Bytes("QmVisualIdentityCID"));
    await registry.connect(creator).updateIdentity("visual", visualHash);
    const reg = await registry.creators(creator.address);
    expect(reg.visualIdentityHash).to.equal(visualHash);

    // ── 3. Mint content item NFT ─────────────────────────────────────────────
    const contentHash = ethers.keccak256(ethers.toUtf8Bytes("raw source content"));
    const tx = await contentNFT
      .connect(creator)
      .mintContentItem("text", contentHash, "ipfs://QmContentMetadata");
    const receipt = await tx.wait();
    const tokenId = 0;
    expect(await contentNFT.ownerOf(tokenId)).to.equal(creator.address);

    // ── 4. Update understanding hash ─────────────────────────────────────────
    const understandingHash = ethers.keccak256(ethers.toUtf8Bytes("QmUnderstandingCID"));
    await contentNFT.connect(creator).updateUnderstanding(tokenId, understandingHash);
    expect((await contentNFT.contentItems(tokenId)).understandingHash).to.equal(understandingHash);

    // ── 5. Append memory entries ─────────────────────────────────────────────
    await memoryLog.connect(creator).appendMemory(Modality.TEXT, Category.TONE, "", "Be casual and witty", 0, "");
    await memoryLog.connect(creator).appendMemory(Modality.VISUAL, 5, "instagram", "Use light-green palette", 0, "");
    expect(await memoryLog.memoryVersion(creator.address)).to.equal(2);
    expect(await memoryLog.getMemoryCount(creator.address)).to.equal(2);

    // ── 6. Create campaign ───────────────────────────────────────────────────
    const plannedAssets = [
      { platform: "x", outputType: AssetType.TEXT, status: AssetStatus.PENDING, assetId: 0, assetHash: ethers.ZeroHash },
      { platform: "instagram", outputType: AssetType.IMAGE, status: AssetStatus.PENDING, assetId: 0, assetHash: ethers.ZeroHash },
    ];
    await campaignMgr.connect(creator).createCampaign(tokenId, plannedAssets);
    const campaigns = await campaignMgr.getCreatorCampaigns(creator.address);
    expect(campaigns.length).to.equal(1);
    const campaignId = campaigns[0];

    // ── 7. Update asset status (PENDING → GENERATING → READY) ────────────────
    await campaignMgr.connect(creator).updateAssetStatus(campaignId, 0, AssetStatus.GENERATING, ethers.ZeroHash);
    let assets = await campaignMgr.getCampaignAssets(campaignId);
    expect(assets[0].status).to.equal(AssetStatus.GENERATING);

    const assetIpfsHash = ethers.keccak256(ethers.toUtf8Bytes("QmTextAsset"));
    await campaignMgr.connect(creator).updateAssetStatus(campaignId, 0, AssetStatus.READY, assetIpfsHash);
    assets = await campaignMgr.getCampaignAssets(campaignId);
    expect(assets[0].status).to.equal(AssetStatus.READY);

    // ── 8. Attest the text asset (oracle only) ───────────────────────────────
    const metaHash = ethers.keccak256(ethers.toUtf8Bytes("QmTextMeta"));
    await attestation
      .connect(oracleSigner)
      .attestAsset(AssetType.TEXT, creator.address, tokenId, campaignId, assetIpfsHash, metaHash, "minds", 0, [0, 1]);

    const attestId = 0;
    const att = await attestation.attestations(attestId);
    expect(att.creator).to.equal(creator.address);
    expect(att.provider).to.equal("minds");
    const citations = await attestation.getAttestationCitations(attestId);
    expect(citations.map(Number)).to.deep.equal([0, 1]);

    // ── 9. Creator approves asset ────────────────────────────────────────────
    await campaignMgr.connect(creator).updateAssetStatus(campaignId, 0, AssetStatus.APPROVED, assetIpfsHash);

    // ── 10. Submit feedback ──────────────────────────────────────────────────
    // Append a new memory from the feedback
    await memoryLog.connect(creator).appendMemory(
      Modality.TEXT, Category.APPROVED_EXAMPLE, "x", "This post got 3x engagement", attestId, "text"
    );
    const newMemoryVersion = await memoryLog.memoryVersion(creator.address);
    expect(newMemoryVersion).to.equal(3);

    await feedback.connect(creator).submitFeedback(
      attestId, AssetType.TEXT, "approve", "Great tone!", Number(newMemoryVersion) - 1
    );
    const feedbackIds = await feedback.getCreatorFeedback(creator.address);
    expect(feedbackIds.length).to.equal(1);

    // ── 11. Request on-chain generation ──────────────────────────────────────
    const stake = ethers.parseEther("0.01");
    await oracle.connect(creator).requestGeneration(
      tokenId, campaignId, AssetType.IMAGE, "instagram",
      ethers.keccak256(ethers.toUtf8Bytes('{"style":"neon-green"}')),
      { value: stake }
    );
    const requests = await oracle.getCreatorRequests(creator.address);
    expect(requests.length).to.equal(1);
    const requestId = requests[0];

    // ── 12. Oracle fulfills generation with refund ────────────────────────────
    const actualCost = ethers.parseEther("0.003");
    const balanceBefore = await ethers.provider.getBalance(creator.address);

    const fulfillTx = await oracle.connect(oracleSigner).fulfillGeneration(
      requestId,
      ethers.keccak256(ethers.toUtf8Bytes("QmImageResult")),
      actualCost
    );
    await expect(fulfillTx)
      .to.emit(oracle, "GenerationFulfilled")
      .withArgs(requestId, ethers.keccak256(ethers.toUtf8Bytes("QmImageResult")), actualCost, stake - actualCost);

    const req = await oracle.requests(requestId);
    expect(req.fulfilled).to.be.true;
    expect(req.actualCostWei).to.equal(actualCost);

    // Verify creator got refund (balance up by ~0.007 MATIC minus gas)
    const balanceAfter = await ethers.provider.getBalance(creator.address);
    expect(balanceAfter).to.be.gt(balanceBefore); // net positive after refund

    // ── 13. Approve second asset → campaign auto-completes ───────────────────
    const imageHash = ethers.keccak256(ethers.toUtf8Bytes("QmImageAsset"));
    await expect(
      campaignMgr.connect(creator).updateAssetStatus(campaignId, 1, AssetStatus.APPROVED, imageHash)
    ).to.emit(campaignMgr, "CampaignCompleted").withArgs(campaignId);

    const campaign = await campaignMgr.campaigns(campaignId);
    expect(campaign.status).to.equal(1); // CampaignStatus.COMPLETE

    console.log("\n  ✅ Full pipeline: Register → NFT → Memory → Campaign → Attest → Feedback → Oracle → Complete");
  });

  it("oracle refund reverts if actualCost exceeds stake", async function () {
    const stake = ethers.parseEther("0.001");
    await oracle.connect(creator).requestGeneration(0, 0, 0, "x", ethers.ZeroHash, { value: stake });
    await expect(
      oracle.connect(oracleSigner).fulfillGeneration(0, ethers.ZeroHash, stake + 1n)
    ).to.be.revertedWith("Cost exceeds stake");
  });

  it("prevents double-fulfillment of a generation request", async function () {
    const stake = ethers.parseEther("0.001");
    await oracle.connect(creator).requestGeneration(0, 0, 0, "x", ethers.ZeroHash, { value: stake });
    await oracle.connect(oracleSigner).fulfillGeneration(0, ethers.ZeroHash, 0);
    await expect(
      oracle.connect(oracleSigner).fulfillGeneration(0, ethers.ZeroHash, 0)
    ).to.be.revertedWith("Already fulfilled");
  });
});
