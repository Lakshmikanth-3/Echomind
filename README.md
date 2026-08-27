# EchoMind

**A persistent, multimodal brand-voice content agent — it remembers how you write, look, and sound, and gets better every time you give it feedback.**

Built for *Creative Minds Jam #1: Hong Kong* (DoraHacks × Minds by Animoca Brands) — Content Repurposing Across Platforms track.

---

## Table of Contents

1. [The Idea](#1-the-idea)
2. [Why This Is Hard (And Why Most Tools Get It Wrong)](#2-why-this-is-hard-and-why-most-tools-get-it-wrong)
3. [How EchoMind Works — High-Level Architecture](#3-how-echomind-works--high-level-architecture)
4. [The Content Pipeline (ASCII Flow)](#4-the-content-pipeline-ascii-flow)
5. [Sequence Diagram — One Full Request](#5-sequence-diagram--one-full-request)
6. [The Memory Model](#6-the-memory-model)
7. [The Feedback Loop (Why Memory Actually Evolves)](#7-the-feedback-loop-why-memory-actually-evolves)
8. [Campaign Continuity State Machine](#8-campaign-continuity-state-machine)
9. [On-Chain Layer](#9-on-chain-layer)
10. [Repository Layout](#10-repository-layout)
11. [Tech Stack](#11-tech-stack)
12. [Setup & Installation](#12-setup--installation)
13. [Environment Variables](#13-environment-variables)
14. [How to Use EchoMind (Step-by-Step)](#14-how-to-use-echomind-step-by-step)
15. [Running Tests](#15-running-tests)
16. [Current Status: What's Real vs. Planned](#16-current-status-whats-real-vs-planned)
17. [Known Limitations](#17-known-limitations)

---

## 1. The Idea

A creator writes **one** piece of long-form content — a blog post, a newsletter, a transcript — and needs it repurposed into a dozen platform-specific shapes: an X thread, an Instagram caption, a LinkedIn post, a Shorts script, a cover image, a voiceover. Doing that by hand is slow. Doing it with a generic AI generator is fast but *forgetful* — every generation starts from zero, ignoring everything you liked or hated about the last ten outputs.

**EchoMind's bet:** an agent that remembers a creator's voice, visual identity, and narration style — and keeps applying that memory consistently across sessions, without being re-told — is categorically more valuable than a stateless generator. Every time a creator approves, rejects, or edits an output, that decision becomes a permanent memory entry that shapes every future generation, forever, for that creator.

The whole point of the product is memory. Generation quality is a means; persistent, evolving, *citable* memory is the end.

---

## 2. Why This Is Hard (And Why Most Tools Get It Wrong)

```
 Generic AI tool                          EchoMind
 ────────────────                          ────────

 "Write me an X thread"                    "Write me an X thread"
        │                                         │
        ▼                                         ▼
  ┌───────────┐                          ┌─────────────────────┐
  │   LLM     │  <- no memory            │  Memory Retrieval    │
  │  (blank)  │     of past feedback     │  tone, banned words, │
  └───────────┘                          │  approved examples,  │
        │                                │  rejected examples   │
        ▼                                └──────────┬───────────┘
  Generic output                                    ▼
  every single time                        ┌─────────────────┐
                                            │       LLM        │
                                            │ (primed w/ voice) │
                                            └────────┬─────────┘
                                                     ▼
                                          Output that sounds like
                                          THIS creator, and keeps
                                          improving with feedback
```

---

## 3. How EchoMind Works — High-Level Architecture

```
                              ┌────────────────────────────┐
                              │         CREATOR             │
                              │   (browser + wallet)         │
                              └───────────────┬──────────────┘
                                              │
                     ┌────────────────────────┼────────────────────────┐
                     │                        │                        │
                     ▼                        ▼                        ▼
           ┌──────────────────┐    ┌──────────────────┐    ┌────────────────────┐
           │   3D Landing      │    │   Content Studio  │    │  Memory / Campaign  │
           │  (Next.js + R3F,  │    │  paste text, pick  │    │      Dashboard       │
           │   Three.js scenes)│    │ platforms, generate │    │  (open campaigns,   │
           └──────────────────┘    └─────────┬──────────┘    │   feedback history)  │
                                              │                └──────────┬──────────┘
                                              ▼                           │
                                   ┌───────────────────────┐              │
                                   │      API Gateway        │◄────────────┘
                                   │   (Express, server.js)   │
                                   └───────────┬───────────┘
                                              │
              ┌────────────────────┬──────────┼──────────┬────────────────────┐
              ▼                    ▼          ▼          ▼                    ▼
     ┌────────────────┐  ┌────────────────┐ ┌───────┐ ┌────────────────┐ ┌───────────┐
     │  Minds Message  │  │  OpenRouter     │ │Eleven │ │   Job Worker    │ │  SQLite    │
     │  API (text gen)  │  │  Images API     │ │ Labs  │ │ (BullMQ/in-proc)│ │  (state)   │
     └────────────────┘  └────────────────┘ │(voice)│ └───────┬────────┘ └───────────┘
                                             └───────┘         │
                                                                ▼
                                     ┌──────────────────────────────────────┐
                                     │              IPFS (Pinata)             │
                                     │   drafts, images, audio → content CID  │
                                     └────────────────────┬───────────────────┘
                                                          ▼
                                     ┌──────────────────────────────────────┐
                                     │         Polygon Amoy (testnet)         │
                                     │  EchoMindRegistry · ContentItemNFT     │
                                     │  MemoryEntryLog · CampaignManager      │
                                     │  AssetAttestation · FeedbackRegistry   │
                                     │  GenerationOracle                      │
                                     └────────────────────┬───────────────────┘
                                                          ▼
                                     ┌──────────────────────────────────────┐
                                     │         The Graph subgraphs            │
                                     │  echomind-memory / -campaigns /       │
                                     │  -feedback → fast GraphQL reads        │
                                     └──────────────────────────────────────┘
```

---

## 4. The Content Pipeline (ASCII Flow)

This is the five-stage pipeline every piece of content moves through, visualized as the "tunnel" the 3D landing page walks visitors through:

```
 ┌─────────┐    ┌────────────┐    ┌───────────┐    ┌────────────┐    ┌──────────┐
 │ INGEST  │───▶│ UNDERSTAND │───▶│ REMEMBER  │───▶│  GENERATE  │───▶│ PUBLISH  │
 └─────────┘    └────────────┘    └───────────┘    └────────────┘    └──────────┘
   paste           LLM reads         pull every        LLM writes/       creator
   text/doc/        the source,      matching           draws/speaks      reviews →
   url              extracts key     memory entry        using retrieved   approve/
                    ideas & tone     (tone, banned       memory as          reject/
                                     phrases, colors,    context             edit
                                     approved examples)
                                                              │
                                                              ▼
                                                     ┌──────────────────┐
                                                     │  FEEDBACK LOOP    │
                                                     │  writes a NEW      │
                                                     │  memory entry —    │
                                                     │  loop closes here  │
                                                     └──────────────────┘
```

Zooming into a single format's generation (e.g. one X thread draft):

```
   contentItem.raw_text
          │
          ▼
 ┌────────────────────┐        ┌─────────────────────────────┐
 │ selectMemoryFor      │──────▶│ tone[-3] banned[-5]           │
 │ Generation(creator,   │       │ structures[-2] approved[-3]   │
 │ format)               │       │ rejected[-2]                  │
 └────────────────────┘        └───────────────┬─────────────┘
                                                │ injected into prompt
                                                ▼
                                     ┌───────────────────┐
                                     │   buildGeneration   │
                                     │   Prompt(text,       │
                                     │   format, memory)     │
                                     └─────────┬─────────┘
                                                ▼
                                     ┌───────────────────┐
                                     │   Minds Mind        │
                                     │  (askMind → poll     │
                                     │   for reply)          │
                                     └─────────┬─────────┘
                                                ▼
                                        draft text + citations
                                        (which exact memory IDs
                                         shaped this draft)
```

---

## 5. Sequence Diagram — One Full Request

*"Creator pastes a blog post and asks for an X thread."*

```
Creator        Frontend        API (server.js)     SQLite      Minds API      Worker/Chain/IPFS
  │                │                  │               │             │                │
  │  paste text    │                  │               │             │                │
  │───────────────▶│                  │               │             │                │
  │                │ POST /api/content│               │             │                │
  │                │─────────────────▶│               │             │                │
  │                │                  │ INSERT content│             │                │
  │                │                  │──────────────▶│             │                │
  │                │                  │ INSERT campaign (planned    │                │
  │                │                  │  formats: x_thread, ig, …)  │                │
  │                │                  │──────────────▶│             │                │
  │                │  { content, campaign }           │             │                │
  │                │◀─────────────────│               │             │                │
  │                │                  │               │             │                │
  │  click Generate│                  │               │             │                │
  │───────────────▶│ POST /api/content/:id/generate   │             │                │
  │                │─────────────────▶│               │             │                │
  │                │                  │ selectMemoryForGeneration()  │                │
  │                │                  │──────────────▶│             │                │
  │                │                  │  memory rows  │             │                │
  │                │                  │◀──────────────│             │                │
  │                │                  │ buildGenerationPrompt()      │                │
  │                │                  │ askMind(prompt)              │                │
  │                │                  │──────────────────────────────▶│                │
  │                │                  │            draft text        │                │
  │                │                  │◀──────────────────────────────│                │
  │                │                  │ INSERT draft (w/ memory_citations)             │
  │                │                  │──────────────▶│             │                │
  │                │                  │ enqueue TEXT_GENERATION job (async, best-effort)│
  │                │                  │─────────────────────────────────────────────────▶│
  │                │  { drafts:[…] }  │               │             │  pin to IPFS,    │
  │                │◀─────────────────│               │             │  attest on-chain │
  │                │                  │               │             │  (if configured) │
  │  see draft     │                  │               │             │                │
  │◀───────────────│                  │               │             │                │
  │                │                  │               │             │                │
  │  click Approve │ POST /api/drafts/:id/feedback     │             │                │
  │───────────────▶│─────────────────▶│               │             │                │
  │                │                  │ INSERT memory_entry           │                │
  │                │                  │  (category=approved_example)  │                │
  │                │                  │──────────────▶│             │                │
  │                │                  │ mark campaign format complete │                │
  │                │                  │──────────────▶│             │                │
  │                │  { updated draft}│               │             │                │
  │                │◀─────────────────│               │             │                │
  │  memory grew   │                  │               │             │                │
  │◀───────────────│                  │               │             │                │
```

The next time this creator generates *anything* in the `x_thread` format, this newly-approved example is pulled back into `selectMemoryForGeneration()` — the loop is closed.

---

## 6. The Memory Model

Memory is **append-only** — nothing is ever edited or deleted, only added. Every entry belongs to one of four modalities and one of eighteen categories:

```
                        ┌─────────────────────────┐
                        │        Creator            │
                        └────────────┬────────────┘
                                     │ owns
                     ┌────────────────┼─────────────────┐
                     ▼                ▼                 ▼
              ┌───────────┐   ┌───────────┐      ┌───────────┐
              │   TEXT     │   │  VISUAL    │      │VIDEO/VOICE │
              │ modality   │   │ modality   │      │ modalities │
              └─────┬─────┘   └─────┬─────┘      └─────┬─────┘
                    │               │                  │
        ┌───────────┼───────┐       │                  │
        ▼           ▼       ▼       ▼                  ▼
     tone      banned_    approved  visual_color   video_editing_style
              phrase      _example  visual_style   voice_selection
                          rejected  visual_comp.    voice_tone  …
                          _example
                    │
                    │ cited by
                    ▼
           ┌──────────────────┐
           │   Generated Draft  │──── memory_citations: [id7, id14, id22]
           │   / Image / Video   │     (exact provenance — "why did
           └──────────────────┘      the model write it this way?")
```

Every generated asset stores **which exact memory entries were used to produce it** — this is the causal-transparency requirement: a judge (or the creator) can always ask "why does this sound like this?" and get a real, traceable answer instead of a black box.

---

## 7. The Feedback Loop (Why Memory Actually Evolves)

```
        ┌───────────────┐
        │  Draft shown    │
        │  to creator      │
        └───────┬───────┘
                │
      ┌──────────┼──────────┐
      ▼          ▼          ▼
  APPROVE     REJECT       EDIT
      │          │          │
      ▼          ▼          ▼
 memory:      memory:     memory:
 approved_    rejected_    tone
 example      example    (from note)
      │          │
      │          ▼
      │      memory:
      │      banned_phrase
      │      (if note given)
      ▼
 campaign format
 marked complete
      │
      ▼
 all formats done? ──yes──▶ campaign COMPLETE
      │no
      ▼
 campaign stays OPEN → shows up in
 "/api/campaigns/open" as a nudge
 next time the creator logs in
```

This is what makes EchoMind "persistent" rather than "stateful for one session": close the tab, come back tomorrow, and the unfinished campaign — and every lesson learned from feedback — is still there.

---

## 8. Campaign Continuity State Machine

Each planned asset inside a campaign moves through a strict state machine (mirrored on-chain in `CampaignManager.sol`):

```
        ┌─────────┐
        │ PENDING  │
        └────┬────┘
             │ worker picks up job
             ▼
        ┌───────────┐
        │GENERATING  │
        └────┬──────┘
             │ output ready
             ▼
        ┌─────────┐
        │  READY   │
        └────┬────┘
     ┌────────┼────────┐
     ▼        ▼         ▼
 ┌────────┐┌─────────┐┌────────┐
 │APPROVED││REJECTED ││ FAILED │
 └───┬────┘└────┬────┘└────────┘
     │          │
     │          └──▶ creator can retry → back to PENDING
     ▼
┌───────────┐
│ PUBLISHED │   (manual for MVP — no auto-publish to platforms)
└───────────┘

Campaign-level rule:
  all planned assets APPROVED  ⟹  Campaign.status = COMPLETE
  any asset still open         ⟹  Campaign.status = OPEN (shows up as a nudge)
```

---

## 9. On-Chain Layer

Seven Solidity contracts (Polygon Amoy testnet) give every piece of state a permanent, auditable, provenance-tracked record:

```
 EchoMindRegistry ──registers──▶ Creator (handle, platforms, identity hashes)
        │
        ▼
 ContentItemNFT ──mints──▶ one NFT per ingested source (ERC-721, provenance anchor)
        │
        ▼
 CampaignManager ──tracks──▶ planned assets × platforms, state machine (§8)
        │
        ▼
 GenerationOracle ──bridges──▶ on-chain request ⇄ off-chain AI generation (stake + fulfill)
        │
        ▼
 AssetAttestation ──records──▶ IPFS hash, provider, cost, memory citations for every asset
        │
        ▼
 FeedbackRegistry ──logs──▶ approve/reject/edit, links to the MemoryEntry it produced
        │
        ▼
 MemoryEntryLog ──appends──▶ the permanent, versioned brand-memory ledger (source of truth)
```

Three [The Graph](https://thegraph.com) subgraphs (`subgraph/echomind-memory`, `-campaigns`, `-feedback`) index these contracts' events into fast, queryable GraphQL endpoints for the frontend.

> See [§16](#16-current-status-whats-real-vs-planned) for exactly which of this is deployed/wired today vs. still integration-pending.

---

## 10. Repository Layout

```
Echomind/
├── contracts/                    Hardhat project — 7 Solidity contracts + tests
│   ├── contracts/*.sol
│   ├── test/*.test.js
│   ├── scripts/deploy.js
│   └── deployments/amoy.json     written after a real deploy
├── server/                       Express API + async job worker
│   └── src/
│       ├── server.js             REST endpoints (content, generate, feedback, memory graph)
│       ├── worker.js             BullMQ/in-process job queue (text/image/voice/video jobs)
│       ├── minds.js              Minds Messaging API client (text generation)
│       ├── image.js              OpenRouter Images API client
│       ├── voice.js              ElevenLabs TTS client
│       ├── ipfs.js               Pinata pinning helpers
│       ├── chain.js              ethers.js v6 contract-write helpers
│       ├── auth.js               SIWE (Sign-In with Ethereum) + JWT
│       └── db.js                 better-sqlite3 schema + connection
├── subgraph/                     3 subgraph definitions (memory, campaigns, feedback)
├── isometric-data-platform-landing-page/   Next.js + React Three Fiber landing page
│   └── components/three/         LivingMemoryScene, PipelineTunnelScene,
│                                  MemoryGraphScene, AssetGalleryScene
├── public/                       Lightweight static frontend (talks directly to the API)
├── PRD.md                        Full product requirements document
└── README.md                     You are here
```

---

## 11. Tech Stack

| Layer | Choice |
|---|---|
| Smart contracts | Solidity ^0.8.19/0.8.24, Hardhat, OpenZeppelin |
| Chain | Polygon Amoy (testnet, chainId 80002) |
| Indexing | The Graph (subgraphs) |
| Off-chain storage | IPFS via Pinata |
| Backend | Node.js, Express, better-sqlite3, BullMQ (Redis optional) |
| Text generation | Minds Messaging API |
| Image generation | OpenRouter (`bytedance-seed/seedream-5-0-lite`) |
| Voice generation | ElevenLabs TTS |
| Auth | SIWE (Sign-In with Ethereum) + JWT |
| Frontend | Next.js, React Three Fiber, Three.js, Tailwind CSS, wagmi/viem |

---

## 12. Setup & Installation

### Prerequisites
- Node.js 18+
- A Polygon Amoy wallet with testnet MATIC ([faucet](https://faucet.polygon.technology))
- API keys: Minds Builder, OpenRouter, ElevenLabs, Pinata (see [§13](#13-environment-variables))

### 1. Clone and configure environment
```bash
git clone https://github.com/Lakshmikanth-3/Echomind.git
cd Echomind
cp .env.example .env    # fill in real keys — see §13
```

### 2. Smart contracts
```bash
cd contracts
npm install
npm run compile
npm test                        # run the Hardhat test suite
npm run deploy:amoy             # writes deployments/amoy.json with real addresses
```

### 3. Backend API + worker
```bash
cd server
npm install
npm run dev                     # http://localhost:3000
```

### 4. Frontend (Next.js + Three.js landing page)
```bash
cd isometric-data-platform-landing-page
pnpm install
pnpm dev                        # http://localhost:3001 (or next available port)
```

### 5. (Optional) Subgraphs
```bash
cd subgraph/echomind-memory
npm install
npm run codegen && npm run build
graph deploy --studio echomind-memory   # repeat for -campaigns, -feedback
```

---

## 13. Environment Variables

All secrets live in a single root `.env` (gitignored). See `.env.example` for the full template.

| Variable | Purpose |
|---|---|
| `MINDS_BUILDER_API_KEY`, `MINDS_MIND_ID` | Text generation via Minds |
| `OPENROUTER_API_KEY` | Image generation via OpenRouter |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Voice synthesis |
| `POLYGON_AMOY_RPC` | RPC endpoint for Amoy testnet |
| `DEPLOYER_KEY` | Wallet private key used to deploy contracts |
| `ORACLE_PRIVATE_KEY` | Wallet authorized to call `attestAsset`/`fulfillGeneration` (can be same wallet as deployer) |
| `PINATA_JWT`, `PINATA_GATEWAY` | IPFS pinning |
| `REDIS_URL` | Optional — leave blank to use the in-process job queue |
| `JWT_SECRET` | Signs session tokens issued after SIWE verification |

---

## 14. How to Use EchoMind (Step-by-Step)

1. **Connect your wallet** on the landing page (SIWE sign-in — no password, just a signature).
2. **Register as a creator** — pick a handle and the platforms you post to (X, Instagram, LinkedIn, YouTube).
3. **Paste your source content** — a blog post, transcript, or long-form draft — into the Content Studio.
4. **Pick your output formats** — X thread, Instagram caption, LinkedIn post, Shorts script, and/or a cover image.
5. **Hit Generate.** EchoMind retrieves your memory (tone, banned phrases, approved/rejected examples, visual preferences), builds a primed prompt per format, and calls the real generation providers.
6. **Review each draft.** For every asset you can see exactly which memory entries were cited to produce it.
7. **Give feedback:**
   - **Approve** → the draft itself becomes a new `approved_example` memory entry.
   - **Reject** (with an optional note) → becomes a `rejected_example`, and the note becomes a `banned_phrase`.
   - **Edit** (with a note) → the note becomes a new `tone` memory entry.
8. **Come back later.** Open campaigns (formats you haven't approved yet) show up automatically as nudges — you never lose track of half-finished work.
9. **Watch your memory graph grow.** The Memory Graph view visualizes every memory entry and which generated assets cite it — a live map of your evolving brand voice.

---

## 15. Running Tests

```bash
# Smart contracts (Hardhat + Chai)
cd contracts && npm test

# Backend API
cd server && npm test
```

---

## 16. Current Status: What's Real vs. Planned

Per this project's own rule (see `PRD.md` §0): **nothing here is faked.** Anything not yet wired to a real provider or a real deployment is explicitly marked below rather than simulated.

| Capability | Status |
|---|---|
| Text generation (Minds) | ✅ Live — real API calls, real replies |
| Image generation (OpenRouter) | ✅ Live — real generated images |
| Voice synthesis (ElevenLabs) | ⚠️ Code complete (`server/src/voice.js`), needs a real `ELEVENLABS_API_KEY` |
| Video assembly (ffmpeg) | 🚧 **Planned / Integration Required** — no ffmpeg binary wired yet, not faked |
| Feedback → memory loop | ✅ Live, working end-to-end in SQLite |
| Smart contracts (7x) | ✅ Written + tested, ⚠️ not yet deployed to Amoy (pending funded wallet) |
| On-chain memory/attestation writes | ⚠️ Code exists (`chain.js`), only fires once contracts are deployed and a creator address is supplied |
| IPFS pinning (Pinata) | ⚠️ Code complete, needs a real `PINATA_JWT` |
| The Graph subgraphs | ✅ Written, not yet deployed (depends on contract deployment) |
| Three.js landing page | ✅ Live — 5 scenes (hero, pipeline tunnel, memory graph, asset gallery, footer) |
| Wallet auth (SIWE) | ✅ Live |
| Multi-language, auto-publish, voice cloning | ❌ Out of scope for MVP (see `PRD.md` §2.3) |

---

## 17. Known Limitations

- The backend currently persists primary state in **SQLite**, not Postgres — the chain is meant to be the ultimate source of truth, but the live request path reads/writes SQLite for speed, with on-chain writes happening as a secondary, best-effort step.
- Two frontends exist in this repo (the Next.js/Three.js app and a lightweight static `public/` client). The Next.js app is the primary demo target.
- Job queue defaults to in-process execution; set `REDIS_URL` to enable BullMQ for real concurrent job processing.
- Confidence flags on generated drafts/images (`confidence_flag`) tell you when there isn't enough approved history yet to trust the output as "on-voice" — treat those as first drafts.
