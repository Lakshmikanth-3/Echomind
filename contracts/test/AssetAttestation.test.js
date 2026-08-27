const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AssetAttestation", function () {
  let attestation;
  let owner, oracle, alice, bob;

  const AssetType = { TEXT: 0, IMAGE: 1, VIDEO: 2, AUDIO: 3 };

  const attestArgs = (creator) => [
    AssetType.IMAGE,              // assetType
    creator,                      // creator
    1,                            // contentItemId
    0,                            // campaignId
    ethers.keccak256(ethers.toUtf8Bytes("QmAsset")), // assetHash
    ethers.keccak256(ethers.toUtf8Bytes("QmMeta")),  // metadataHash
    "openrouter",                 // provider
    ethers.parseUnits("0.035", 18), // costWei
    [0, 1, 2],                    // memoryCitations
  ];

  beforeEach(async function () {
    [owner, oracle, alice, bob] = await ethers.getSigners();
    const AssetAttestation = await ethers.getContractFactory("AssetAttestation");
    attestation = await AssetAttestation.deploy(oracle.address);
  });

  // ─── attestAsset ──────────────────────────────────────────────────────────

  describe("attestAsset", function () {
    it("attests asset when called by oracle and emits AssetAttested", async function () {
      const args = attestArgs(alice.address);
      const tx = await attestation.connect(oracle).attestAsset(...args);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);
      await expect(tx)
        .to.emit(attestation, "AssetAttested")
        .withArgs(0, alice.address, AssetType.IMAGE, args[4], "openrouter", block.timestamp);
    });

    it("reverts when called by non-oracle", async function () {
      await expect(
        attestation.connect(alice).attestAsset(...attestArgs(alice.address))
      ).to.be.revertedWith("Caller is not oracle");
    });

    it("reverts when called by owner (not oracle)", async function () {
      await expect(
        attestation.connect(owner).attestAsset(...attestArgs(alice.address))
      ).to.be.revertedWith("Caller is not oracle");
    });

    it("stores all attestation fields correctly", async function () {
      const args = attestArgs(alice.address);
      await attestation.connect(oracle).attestAsset(...args);

      const a = await attestation.attestations(0);
      expect(a.assetType).to.equal(AssetType.IMAGE);
      expect(a.creator).to.equal(alice.address);
      expect(a.contentItemId).to.equal(1);
      expect(a.campaignId).to.equal(0);
      expect(a.assetHash).to.equal(args[4]);
      expect(a.metadataHash).to.equal(args[5]);
      expect(a.provider).to.equal("openrouter");
    });

    it("tracks attestations per creator", async function () {
      await attestation.connect(oracle).attestAsset(...attestArgs(alice.address));
      await attestation.connect(oracle).attestAsset(...attestArgs(alice.address));

      const ids = await attestation.getCreatorAttestations(alice.address);
      expect(ids.length).to.equal(2);
      expect(ids[0]).to.equal(0);
      expect(ids[1]).to.equal(1);
    });

    it("stores memory citations correctly", async function () {
      await attestation.connect(oracle).attestAsset(...attestArgs(alice.address));
      const citations = await attestation.getAttestationCitations(0);
      expect(citations.map(Number)).to.deep.equal([0, 1, 2]);
    });

    it("increments attestationCounter", async function () {
      expect(await attestation.attestationCounter()).to.equal(0);
      await attestation.connect(oracle).attestAsset(...attestArgs(alice.address));
      expect(await attestation.attestationCounter()).to.equal(1);
    });
  });

  // ─── setOracle ────────────────────────────────────────────────────────────

  describe("setOracle", function () {
    it("owner can change oracle and emits OracleUpdated", async function () {
      await expect(attestation.connect(owner).setOracle(bob.address))
        .to.emit(attestation, "OracleUpdated")
        .withArgs(oracle.address, bob.address);

      expect(await attestation.oracle()).to.equal(bob.address);
    });

    it("after oracle change, old oracle cannot attest", async function () {
      await attestation.connect(owner).setOracle(bob.address);
      await expect(
        attestation.connect(oracle).attestAsset(...attestArgs(alice.address))
      ).to.be.revertedWith("Caller is not oracle");
    });

    it("after oracle change, new oracle can attest", async function () {
      await attestation.connect(owner).setOracle(bob.address);
      await expect(
        attestation.connect(bob).attestAsset(...attestArgs(alice.address))
      ).to.emit(attestation, "AssetAttested");
    });

    it("non-owner cannot change oracle", async function () {
      await expect(
        attestation.connect(alice).setOracle(bob.address)
      ).to.be.reverted;
    });
  });

  // ─── getCreatorAttestationCount ───────────────────────────────────────────

  describe("getCreatorAttestationCount", function () {
    it("returns 0 for new creator", async function () {
      expect(await attestation.getCreatorAttestationCount(alice.address)).to.equal(0);
    });

    it("returns correct count after multiple attestations", async function () {
      await attestation.connect(oracle).attestAsset(...attestArgs(alice.address));
      await attestation.connect(oracle).attestAsset(...attestArgs(alice.address));
      await attestation.connect(oracle).attestAsset(...attestArgs(bob.address));
      expect(await attestation.getCreatorAttestationCount(alice.address)).to.equal(2);
      expect(await attestation.getCreatorAttestationCount(bob.address)).to.equal(1);
    });
  });
});

async function latestTimestamp() {
  const block = await ethers.provider.getBlock("latest");
  return block.timestamp;
}
