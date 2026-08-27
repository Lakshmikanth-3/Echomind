const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();

  console.log("═══════════════════════════════════════════════");
  console.log("  EchoMind Contract Deployment");
  console.log("═══════════════════════════════════════════════");
  console.log("  Network   :", network.name, `(chainId: ${network.chainId})`);
  console.log("  Deployer  :", deployer.address);
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("  Balance   :", ethers.formatEther(balance), "MATIC");
  console.log("═══════════════════════════════════════════════\n");

  const deployed = {};

  // 1 ─ EchoMindRegistry
  process.stdout.write("  [1/7] EchoMindRegistry ...     ");
  const Registry = await ethers.getContractFactory("EchoMindRegistry");
  const registry = await Registry.deploy();
  await registry.waitForDeployment();
  deployed.EchoMindRegistry = await registry.getAddress();
  console.log(deployed.EchoMindRegistry);

  // 2 ─ ContentItemNFT
  process.stdout.write("  [2/7] ContentItemNFT ...       ");
  const ContentNFT = await ethers.getContractFactory("ContentItemNFT");
  const contentNFT = await ContentNFT.deploy();
  await contentNFT.waitForDeployment();
  deployed.ContentItemNFT = await contentNFT.getAddress();
  console.log(deployed.ContentItemNFT);

  // 3 ─ MemoryEntryLog
  process.stdout.write("  [3/7] MemoryEntryLog ...       ");
  const MemoryLog = await ethers.getContractFactory("MemoryEntryLog");
  const memoryLog = await MemoryLog.deploy();
  await memoryLog.waitForDeployment();
  deployed.MemoryEntryLog = await memoryLog.getAddress();
  console.log(deployed.MemoryEntryLog);

  // 4 ─ CampaignManager
  process.stdout.write("  [4/7] CampaignManager ...      ");
  const CampaignMgr = await ethers.getContractFactory("CampaignManager");
  const campaignMgr = await CampaignMgr.deploy();
  await campaignMgr.waitForDeployment();
  deployed.CampaignManager = await campaignMgr.getAddress();
  console.log(deployed.CampaignManager);

  // 5 ─ AssetAttestation (oracle = deployer for hackathon demo)
  process.stdout.write("  [5/7] AssetAttestation ...     ");
  const Attestation = await ethers.getContractFactory("AssetAttestation");
  const attestation = await Attestation.deploy(deployer.address);
  await attestation.waitForDeployment();
  deployed.AssetAttestation = await attestation.getAddress();
  console.log(deployed.AssetAttestation);

  // 6 ─ FeedbackRegistry
  process.stdout.write("  [6/7] FeedbackRegistry ...     ");
  const Feedback = await ethers.getContractFactory("FeedbackRegistry");
  const feedback = await Feedback.deploy();
  await feedback.waitForDeployment();
  deployed.FeedbackRegistry = await feedback.getAddress();
  console.log(deployed.FeedbackRegistry);

  // 7 ─ GenerationOracle (oracle = deployer for hackathon demo)
  process.stdout.write("  [7/7] GenerationOracle ...     ");
  const Oracle = await ethers.getContractFactory("GenerationOracle");
  const oracle = await Oracle.deploy(deployer.address);
  await oracle.waitForDeployment();
  deployed.GenerationOracle = await oracle.getAddress();
  console.log(deployed.GenerationOracle);

  // ─── Save deployment manifest ─────────────────────────────────────────────
  const manifest = {
    network: network.name,
    chainId: Number(network.chainId),
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    contracts: deployed,
  };

  const outDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "amoy.json");
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2));

  console.log("\n═══════════════════════════════════════════════");
  console.log("  Deployment complete!");
  console.log(`  Manifest → ${outPath}`);
  console.log("═══════════════════════════════════════════════");
  console.log("\nNext steps:");
  console.log("  1. Update subgraph/echomind-*/subgraph.yaml with the above addresses");
  console.log("  2. Run: graph deploy --studio echomind-memory (and campaigns, feedback)");
  console.log("  3. Set VITE_SUBGRAPH_* env vars in the frontend");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
