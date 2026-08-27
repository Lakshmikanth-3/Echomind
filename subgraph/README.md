# EchoMind Subgraphs

This directory contains The Graph subgraph definitions for the **EchoMind** platform on Polygon Amoy testnet.

## Architecture Overview

EchoMind uses three focused subgraphs to index on-chain events and provide performant GraphQL query APIs for the frontend and AI agents:

1. **`echomind-memory`**: Indexes creator identity registrations (`EchoMindRegistry`) and dynamic persona memory updates (`MemoryEntryLog`), allowing instant retrieval of modal memory logs (text, visual, video, voice) and version histories.
2. **`echomind-campaigns`**: Indexes cross-platform campaigns and planned/generated assets (`CampaignManager`), tracking lifecycle status from open to completion.
3. **`echomind-feedback`**: Indexes creator feedback submissions (`FeedbackRegistry`), mapping approvals, rejections, edits, notes, and resulting memory entries.

---

## Directory Structure

```
subgraph/
├── README.md
├── echomind-memory/
│   ├── abis/
│   │   ├── EchoMindRegistry.json
│   │   └── MemoryEntryLog.json
│   ├── src/
│   │   └── mapping.ts
│   ├── package.json
│   ├── schema.graphql
│   ├── subgraph.yaml
│   └── tsconfig.json
├── echomind-campaigns/
│   ├── abis/
│   │   └── CampaignManager.json
│   ├── src/
│   │   └── mapping.ts
│   ├── package.json
│   ├── schema.graphql
│   ├── subgraph.yaml
│   └── tsconfig.json
└── echomind-feedback/
    ├── abis/
    │   └── FeedbackRegistry.json
    ├── src/
    │   └── mapping.ts
    ├── package.json
    ├── schema.graphql
    ├── subgraph.yaml
    └── tsconfig.json
```

---

## 1. Updating Contract Addresses Post-Deployment

After deploying smart contracts using the Hardhat / Foundry deploy scripts (`scripts/deploy.js`), contract addresses will be stored in `contracts/deployments/amoy.json`.

Update the placeholder `0x0000000000000000000000000000000000000000` address in each `subgraph.yaml`:

### A. `subgraph/echomind-memory/subgraph.yaml`
- `EchoMindRegistry` -> Update `source.address` and `source.startBlock`
- `MemoryEntryLog` -> Update `source.address` and `source.startBlock`

### B. `subgraph/echomind-campaigns/subgraph.yaml`
- `CampaignManager` -> Update `source.address` and `source.startBlock`

### C. `subgraph/echomind-feedback/subgraph.yaml`
- `FeedbackRegistry` -> Update `source.address` and `source.startBlock`

> **Tip:** Setting `startBlock` to the exact block number of the contract deployment transaction avoids scanning unnecessary historical blocks and speeds up subgraph indexing.

---

## 2. Deployment to The Graph Studio

### Prerequisites
Install the Graph CLI globally:
```bash
npm install -g @graphprotocol/graph-cli
```

### Authenticate
Log in to [The Graph Studio](https://thegraph.com/studio/) and copy your deploy key:
```bash
graph auth --studio <YOUR_DEPLOY_KEY>
```

### Create Subgraphs in Graph Studio
In the Graph Studio dashboard, create three subgraphs with the following slugs:
1. `echomind-memory`
2. `echomind-campaigns`
3. `echomind-feedback`

### Build and Deploy Each Subgraph

#### 1. Deploy `echomind-memory`
```bash
cd subgraph/echomind-memory
npm install
npm run codegen
npm run build
graph deploy --studio echomind-memory
```

#### 2. Deploy `echomind-campaigns`
```bash
cd ../echomind-campaigns
npm install
npm run codegen
npm run build
graph deploy --studio echomind-campaigns
```

#### 3. Deploy `echomind-feedback`
```bash
cd ../echomind-feedback
npm install
npm run codegen
npm run build
graph deploy --studio echomind-feedback
```

---

## 3. Local Development (Optional)

If running a local Graph node via Docker:
```bash
# In each subgraph directory:
npm run create-local
npm run deploy-local
```

---

## 4. Sample GraphQL Queries

### A. `echomind-memory` Queries

#### Fetch Creator Profile and Latest Memory Entries
```graphql
query GetCreatorMemory($creatorAddress: Bytes!) {
  creator(id: $creatorAddress) {
    id
    handle
    platforms
    memoryVersion
    entryCount
    createdAt
    updatedAt
  }
  memoryEntries(
    where: { creator: $creatorAddress }
    orderBy: version
    orderDirection: desc
    first: 20
  ) {
    id
    version
    modality
    category
    format
    content
    sourceAssetId
    sourceAssetType
    createdAt
    blockNumber
    transactionHash
  }
}
```

#### Filter Memory Entries by Modality (e.g. TEXT / VOICE / VISUAL)
```graphql
query GetVoiceMemories($creatorAddress: Bytes!) {
  memoryEntries(
    where: {
      creator: $creatorAddress,
      modality: "VOICE"
    }
    orderBy: version
    orderDirection: desc
  ) {
    id
    version
    category
    content
    createdAt
  }
}
```

---

### B. `echomind-campaigns` Queries

#### Fetch Active Campaigns with Derived Assets
```graphql
query GetCreatorCampaigns($creatorAddress: Bytes!) {
  campaigns(
    where: { creator: $creatorAddress }
    orderBy: createdAt
    orderDirection: desc
  ) {
    id
    contentItemId
    status
    createdAt
    lastTouchedAt
    assets(orderBy: assetIndex, orderDirection: asc) {
      id
      assetIndex
      platform
      outputType
      status
      assetId
      assetHash
      updatedAt
    }
  }
}
```

#### Fetch Open Campaigns Only
```graphql
query GetOpenCampaigns {
  campaigns(
    where: { status: "OPEN" }
    orderBy: lastTouchedAt
    orderDirection: desc
  ) {
    id
    creator
    contentItemId
    lastTouchedAt
    assets {
      platform
      outputType
      status
    }
  }
}
```

---

### C. `echomind-feedback` Queries

#### Fetch Recent Feedback for a Creator
```graphql
query GetCreatorFeedback($creatorAddress: Bytes!) {
  feedbacks(
    where: { creator: $creatorAddress }
    orderBy: createdAt
    orderDirection: desc
    first: 50
  ) {
    id
    assetId
    assetType
    feedbackType
    note
    resultingMemoryEntryId
    createdAt
    transactionHash
  }
}
```

#### Fetch Feedback by Specific Asset ID
```graphql
query GetAssetFeedback($assetId: BigInt!) {
  feedbacks(
    where: { assetId: $assetId }
    orderBy: createdAt
    orderDirection: desc
  ) {
    id
    creator
    feedbackType
    note
    resultingMemoryEntryId
    createdAt
  }
}
```

---

## 5. Setting Subgraph URLs in Frontend `.env`

Once deployed to The Graph Studio, copy the Query URLs for each subgraph and add them to your frontend `.env` (or `.env.local`):

```env
# The Graph Studio Query Endpoints (Polygon Amoy)
NEXT_PUBLIC_MEMORY_SUBGRAPH_URL=https://api.studio.thegraph.com/query/<STUDIO_ID>/echomind-memory/v0.0.1
NEXT_PUBLIC_CAMPAIGNS_SUBGRAPH_URL=https://api.studio.thegraph.com/query/<STUDIO_ID>/echomind-campaigns/v0.0.1
NEXT_PUBLIC_FEEDBACK_SUBGRAPH_URL=https://api.studio.thegraph.com/query/<STUDIO_ID>/echomind-feedback/v0.0.1
```

In the client application, you can query these endpoints using `urql`, `@apollo/client`, or plain `fetch`.
