const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("MemoryEntryLog", function () {
  let memoryLog;
  let alice, bob;

  // Enum values as numbers
  const Modality = { TEXT: 0, VISUAL: 1, VIDEO: 2, VOICE: 3 };
  const Category = {
    TONE: 0, BANNED_PHRASE: 1, PREFERRED_STRUCTURE: 2, APPROVED_EXAMPLE: 3,
    REJECTED_EXAMPLE: 4, VISUAL_COLOR: 5, VISUAL_TYPOGRAPHY: 6, VISUAL_STYLE: 7,
    VISUAL_COMPOSITION: 8, VISUAL_ASPECT_RATIO: 9, VIDEO_EDITING_STYLE: 10,
    VIDEO_HOOK_STYLE: 11, VIDEO_CAPTION_STYLE: 12, VIDEO_TRANSITION_STYLE: 13,
    VOICE_SELECTION: 14, VOICE_SPEED: 15, VOICE_TONE: 16, VOICE_LANGUAGE: 17,
  };

  beforeEach(async function () {
    [, alice, bob] = await ethers.getSigners();
    const MemoryEntryLog = await ethers.getContractFactory("MemoryEntryLog");
    memoryLog = await MemoryEntryLog.deploy();
  });

  // ─── appendMemory ─────────────────────────────────────────────────────────

  describe("appendMemory", function () {
    it("appends an entry and emits MemoryAppended", async function () {
      const tx = await memoryLog
        .connect(alice)
        .appendMemory(Modality.TEXT, Category.TONE, "x_thread", "Be casual", 0, "");
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);
      await expect(tx)
        .to.emit(memoryLog, "MemoryAppended")
        .withArgs(
          alice.address,
          1, // version
          Modality.TEXT,
          Category.TONE,
          "Be casual",
          block.timestamp
        );
    });

    it("increments version per creator independently", async function () {
      await memoryLog.connect(alice).appendMemory(Modality.TEXT, Category.TONE, "", "A1", 0, "");
      await memoryLog.connect(alice).appendMemory(Modality.TEXT, Category.TONE, "", "A2", 0, "");
      await memoryLog.connect(bob).appendMemory(Modality.TEXT, Category.TONE, "", "B1", 0, "");

      expect(await memoryLog.memoryVersion(alice.address)).to.equal(2);
      expect(await memoryLog.memoryVersion(bob.address)).to.equal(1);
    });

    it("increments global totalEntries", async function () {
      expect(await memoryLog.totalEntries()).to.equal(0);
      await memoryLog.connect(alice).appendMemory(Modality.TEXT, Category.TONE, "", "A", 0, "");
      await memoryLog.connect(bob).appendMemory(Modality.VISUAL, Category.VISUAL_COLOR, "", "B", 0, "");
      expect(await memoryLog.totalEntries()).to.equal(2);
    });

    it("stores all fields correctly", async function () {
      await memoryLog
        .connect(alice)
        .appendMemory(Modality.VISUAL, Category.VISUAL_COLOR, "instagram", "Neon green", 42, "image");

      const entries = await memoryLog.getMemories(alice.address);
      expect(entries.length).to.equal(1);
      const e = entries[0];
      expect(e.creator).to.equal(alice.address);
      expect(e.modality).to.equal(Modality.VISUAL);
      expect(e.category).to.equal(Category.VISUAL_COLOR);
      expect(e.format).to.equal("instagram");
      expect(e.content).to.equal("Neon green");
      expect(e.sourceAssetId).to.equal(42);
      expect(e.sourceAssetType).to.equal("image");
    });

    it("reverts for empty content", async function () {
      await expect(
        memoryLog.connect(alice).appendMemory(Modality.TEXT, Category.TONE, "", "", 0, "")
      ).to.be.revertedWith("Content cannot be empty");
    });

    it("supports all 18 categories without reverting", async function () {
      const allCategories = Object.values(Category);
      for (const cat of allCategories) {
        const modality = cat < 5 ? Modality.TEXT : cat < 10 ? Modality.VISUAL : cat < 14 ? Modality.VIDEO : Modality.VOICE;
        await memoryLog
          .connect(alice)
          .appendMemory(modality, cat, "", `content-${cat}`, 0, "");
      }
      expect(await memoryLog.getMemoryCount(alice.address)).to.equal(18);
    });
  });

  // ─── getMemories / getMemoryAt ────────────────────────────────────────────

  describe("getMemories", function () {
    it("returns empty array for address with no entries", async function () {
      const entries = await memoryLog.getMemories(alice.address);
      expect(entries.length).to.equal(0);
    });

    it("returns all entries in order", async function () {
      await memoryLog.connect(alice).appendMemory(Modality.TEXT, Category.TONE, "", "first", 0, "");
      await memoryLog.connect(alice).appendMemory(Modality.TEXT, Category.BANNED_PHRASE, "", "second", 0, "");
      const entries = await memoryLog.getMemories(alice.address);
      expect(entries.length).to.equal(2);
      expect(entries[0].content).to.equal("first");
      expect(entries[1].content).to.equal("second");
    });
  });

  describe("getMemoryAt", function () {
    it("returns entry at specific index", async function () {
      await memoryLog.connect(alice).appendMemory(Modality.TEXT, Category.TONE, "", "idx0", 0, "");
      await memoryLog.connect(alice).appendMemory(Modality.VOICE, Category.VOICE_TONE, "", "idx1", 0, "");
      const entry = await memoryLog.getMemoryAt(alice.address, 1);
      expect(entry.content).to.equal("idx1");
    });

    it("reverts on out-of-bounds index", async function () {
      await expect(
        memoryLog.getMemoryAt(alice.address, 0)
      ).to.be.revertedWith("Out of bounds");
    });
  });
});

async function latestTimestamp() {
  const block = await ethers.provider.getBlock("latest");
  return block.timestamp;
}
