const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("EchoMindRegistry", function () {
  let registry;
  let owner, alice, bob;

  beforeEach(async function () {
    [owner, alice, bob] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("EchoMindRegistry");
    registry = await Registry.deploy();
  });

  // ─── registerCreator ──────────────────────────────────────────────────────

  describe("registerCreator", function () {
    it("registers a new creator and emits CreatorRegistered", async function () {
      const platforms = ["x", "instagram"];
      const tx = await registry.connect(alice).registerCreator("@alice", platforms);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);
      await expect(tx)
        .to.emit(registry, "CreatorRegistered")
        .withArgs(alice.address, "@alice", block.timestamp);

      const creator = await registry.creators(alice.address);
      expect(creator.handle).to.equal("@alice");
      expect(creator.exists).to.be.true;
      expect(creator.owner).to.equal(alice.address);
    });

    it("stores platforms correctly", async function () {
      await registry.connect(alice).registerCreator("@alice", ["x", "tiktok"]);
      const platforms = await registry.getCreatorPlatforms(alice.address);
      expect(platforms).to.deep.equal(["x", "tiktok"]);
    });

    it("reverts if creator already registered", async function () {
      await registry.connect(alice).registerCreator("@alice", []);
      await expect(
        registry.connect(alice).registerCreator("@alice2", [])
      ).to.be.revertedWith("Already registered");
    });

    it("reverts if handle is already taken by another wallet", async function () {
      await registry.connect(alice).registerCreator("@taken", []);
      await expect(
        registry.connect(bob).registerCreator("@taken", [])
      ).to.be.revertedWith("Handle taken");
    });

    it("maps handle hash to creator address", async function () {
      await registry.connect(alice).registerCreator("@alice", []);
      const handleHash = ethers.keccak256(ethers.toUtf8Bytes("@alice"));
      expect(await registry.handleToCreator(handleHash)).to.equal(alice.address);
    });
  });

  // ─── updateIdentity ───────────────────────────────────────────────────────

  describe("updateIdentity", function () {
    beforeEach(async function () {
      await registry.connect(alice).registerCreator("@alice", []);
    });

    it("updates visual identity hash and emits event", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("QmVisualCID"));
      await expect(registry.connect(alice).updateIdentity("visual", hash))
        .to.emit(registry, "IdentityUpdated")
        .withArgs(alice.address, "visual", hash);

      const creator = await registry.creators(alice.address);
      expect(creator.visualIdentityHash).to.equal(hash);
    });

    it("updates voice identity hash", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("QmVoiceCID"));
      await registry.connect(alice).updateIdentity("voice", hash);
      const creator = await registry.creators(alice.address);
      expect(creator.voiceIdentityHash).to.equal(hash);
    });

    it("reverts for unknown domain", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("x"));
      await expect(
        registry.connect(alice).updateIdentity("unknown", hash)
      ).to.be.revertedWith("Unknown domain: use 'visual' or 'voice'");
    });

    it("reverts if not registered", async function () {
      const hash = ethers.keccak256(ethers.toUtf8Bytes("x"));
      await expect(
        registry.connect(bob).updateIdentity("visual", hash)
      ).to.be.revertedWith("Not registered");
    });
  });

  // ─── updatePlatforms ──────────────────────────────────────────────────────

  describe("updatePlatforms", function () {
    it("replaces platforms and emits event", async function () {
      await registry.connect(alice).registerCreator("@alice", ["x"]);
      await expect(
        registry.connect(alice).updatePlatforms(["instagram", "linkedin", "youtube"])
      ).to.emit(registry, "PlatformsUpdated");

      const platforms = await registry.getCreatorPlatforms(alice.address);
      expect(platforms).to.deep.equal(["instagram", "linkedin", "youtube"]);
    });
  });

  // ─── isRegistered ─────────────────────────────────────────────────────────

  describe("isRegistered", function () {
    it("returns true for registered creator", async function () {
      await registry.connect(alice).registerCreator("@alice", []);
      expect(await registry.isRegistered(alice.address)).to.be.true;
    });

    it("returns false for unregistered address", async function () {
      expect(await registry.isRegistered(bob.address)).to.be.false;
    });
  });
});

async function latestTimestamp() {
  const block = await ethers.provider.getBlock("latest");
  return block.timestamp;
}
