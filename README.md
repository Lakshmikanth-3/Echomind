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
     │  Minds Message  │  │  Pollinations   │ │Eleven │ │   Job Worker    │ │  SQLite    │
     │  API (text gen)  │  │  (free image)   │ │ Labs  │ │ (BullMQ/in-proc)│ │  (state)   │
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

> **Status: Phase 2 architecture, not deployed for this submission.** The contracts below are written and pass their Hardhat test suite, but deploying to Amoy and wiring the demo through them was deliberately dropped to protect time for the memory/feedback loop judges actually score — see [§16](#16-current-status-whats-real-vs-planned). The real, judged product runs entirely on the SQLite-backed API described in §6.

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
│       ├── image.js              Pollinations.ai image client (free, no key required)
│       ├── voice.js              Microsoft Edge TTS client (free, no key)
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
| Image generation | Pollinations.ai (`flux`) — free, no API key or cost |
| Voice generation | Microsoft Edge TTS (`msedge-tts`) — free, no API key or cost |
| Auth | SIWE (Sign-In with Ethereum) + JWT |
| Frontend | Next.js, React Three Fiber, Three.js, Tailwind CSS, wagmi/viem |

---

## 12. Setup & Installation

### To run the actual demo (this is the whole app)

**Prerequisites:** Node.js 18+, a Minds Builder API key + Mind ID. That's it — image generation (Pollinations.ai) and voice generation (Microsoft Edge TTS) both need no key and no cost at all.

```bash
git clone https://github.com/Lakshmikanth-3/Echomind.git
cd Echomind
cp .env.example .env    # fill in MINDS_BUILDER_API_KEY, MINDS_MIND_ID

cd server
npm install
npm run dev              # http://localhost:3000 — serves both the API and the frontend (public/)
```

Open `http://localhost:3000`. That page (`public/index.html` + `app.js`) *is* the product: paste source content, generate text/image/voice, approve/reject with notes, watch the memory graph and nudge banner update in real time.

### A second real client: the Next.js / Three.js studio

`isometric-data-platform-landing-page/` is now a second, fully wired client against the same live API (`server/src/server.js`) — same ingest → generate → feedback → memory-graph flow as `public/`, styled with the 3D/shadcn design system. It calls the real API, not hardcoded demo data; wallet-connect UI and "on-chain" copy were removed since the live product needs neither. With the API server already running on `:3000`:

```bash
cd isometric-data-platform-landing-page
pnpm install
pnpm dev              # http://localhost:3001 — NEXT_PUBLIC_API_BASE_URL (.env.local) points it at :3000
```

### Everything below is Phase 2 architecture — not required to run or judge the demo

The contracts and subgraphs were built to prove out an on-chain persistence layer, but none of it is deployed or wired into the live demo path (see [§16](#16-current-status-whats-real-vs-planned)). They're included in the repo as evidence of the design, not as something you need to stand up.

```bash
# Smart contracts (written + tested, not deployed — needs a funded Amoy wallet)
cd contracts && npm install && npm test

# Subgraphs (needs contracts deployed first)
cd subgraph/echomind-memory && npm install && npm run codegen && npm run build
```

---

## 13. Environment Variables

All secrets live in a single root `.env` (gitignored). See `.env.example` for the full template.

**Required to run the demo:**

| Variable | Purpose |
|---|---|
| `MINDS_BUILDER_API_KEY`, `MINDS_MIND_ID` | Text generation via Minds |

**Optional, unlocks more of the demo:**

| Variable | Purpose |
|---|---|
| `EDGE_TTS_VOICE_ID` | Voice synthesis via Microsoft Edge TTS — free, no key at all, defaults to `en-US-GuyNeural` |
| `POLLINATIONS_MODEL` | Image generation model override — free, no key needed, defaults to `flux` |
| `REDIS_URL` | Optional — leave blank to use the in-process job queue |

**Phase 2 architecture — not needed to run or judge the demo:**

| Variable | Purpose |
|---|---|
| `POLYGON_AMOY_RPC`, `DEPLOYER_KEY`, `ORACLE_PRIVATE_KEY` | Deploying/calling the (undeployed) smart contracts |
| `PINATA_JWT`, `PINATA_GATEWAY` | IPFS pinning — unused in the live demo path |
| `JWT_SECRET` | Signs tokens for SIWE wallet auth — no route currently requires auth |

---

## 14. How to Use EchoMind (Step-by-Step)

This is the real flow through the Studio panel at `http://localhost:3001` (or the equivalent `public/index.html` + `app.js` reference client, when its UI is enabled) — no wallet connection, no registration screen; a single-creator workspace is created automatically on first load (rename it via "edit" next to the creator name in the header).

1. **Paste your source content** — a blog post, transcript, or long-form draft — into the left panel, and pick which text formats to generate (X thread, Instagram, LinkedIn, Shorts script).
2. **Hit "Ingest & generate."** EchoMind retrieves your memory (tone, banned phrases, approved/rejected examples), builds a primed prompt per format, and calls the real Minds API.
3. **Generate images and voice** from the Images/Voice panels for the same content item — both are free and need no API key (Pollinations.ai for images, Microsoft Edge TTS for voice).
4. **Assemble a video** from the Video panel — requires a `shorts_script` draft; breaks it into scenes (real LLM call), generates a real image + narration per scene, then assembles a real, playable .mp4 with ffmpeg (with a sidecar .srt captions file).
5. **Review each asset.** Every draft, image, voiceover, and video shows exactly which memory entries were cited to produce it, plus a low-confidence flag when there isn't much prior approved data yet.
6. **Give feedback** on any draft/image/voiceover/video:
   - **Approve** → the asset itself becomes a new `approved_example` memory entry.
   - **Reject** (with an optional note) → becomes a `rejected_example`, and the note becomes a domain-specific memory entry (`banned_phrase` for text, `visual_style` for images, `voice_tone` for voice, `video_editing_style` for video).
   - **Edit-with-note** → the note becomes a new memory entry in that same domain.
7. **Come back later.** Open campaigns (formats you haven't approved yet) show up automatically as a nudge banner, flagged as stale once they've waited 4+ hours — you never lose track of half-finished work.
8. **Watch your memory graph grow.** The Memory Graph panel visualizes every memory entry and which generated assets cite it — a live map of your evolving brand voice, built from real data. The Next.js/Three.js studio's memory graph (§12) shows the same live data in a 3D view.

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

**Nothing below is faked — anything not yet wired to a real provider or deployment is explicitly marked, not simulated.** Judges should evaluate the app at `http://localhost:3001` (the Next.js/Three.js studio, `isometric-data-platform-landing-page/`) — that is the real, working product. `public/` (served on `:3000`) is a plain-HTML reference implementation of the same API; its UI is currently disabled (the Express server no longer serves it) so `:3001` is the one live UI.

| Capability | Status |
|---|---|
| Text generation (Minds) | ✅ Live — real API calls, real replies |
| Image generation (Pollinations.ai) | ✅ Live — real generated images, free, no API key |
| Voice synthesis (Microsoft Edge TTS) | ✅ Live — real generated audio, free, no API key. (ElevenLabs was tried first; its free tier auto-blocked itself as "unusual activity" from this dev environment's IP, so we switched providers rather than fake audio.) |
| Video assembly (ffmpeg) | ✅ Live — real pipeline: shorts_script draft → LLM scene breakdown (Minds) → per-scene image (Pollinations) + narration (Edge TTS) → ffmpeg per-scene clip → concat into a real playable .mp4 with a sidecar .srt. Verified end-to-end with a real 44s video. Labeled "AI-assembled video" (script + AI images + AI voice, programmatically edited) — not a generative-video model, see `PRD.md` §4.7/FR-28. |
| Feedback → memory loop | ✅ Live, working end-to-end in SQLite, across text/image/voice/video |
| Autonomous nudge (stale campaigns) | ✅ Live — banner flags campaigns open 4+ hours with no scheduler required (checked on page load) |
| Smart contracts (7x) | ✅ Written + tested (50/50 passing) — deployment to Amoy is queued: a fresh deployer wallet was generated, funding via the public faucet is pending, deploy script (`contracts/scripts/deploy.js`) runs the moment it's funded |
| On-chain memory/attestation writes, IPFS pinning, The Graph subgraphs | ⚠️ Code exists, not yet exercised by the live demo path pending contract deployment above — SQLite remains the real, authoritative source of truth for the submission regardless |
| Three.js/Next.js landing page | ✅ Live — wired to the real API (`lib/api.ts`), same functional surface as `public/index.html` (ingest, generate, feedback, memory graph, asset gallery), on a separate dev port (`:3001`). Wallet-connect UI and "on-chain" copy were removed from this page since the live product needs neither; chain/contracts remain Phase 2/not deployed. |
| Wallet auth (SIWE) | ⚠️ Code exists (`server/src/auth.js`), no route requires it — the app is fully usable without a wallet |
| Multi-language, auto-publish, voice cloning | ❌ Out of scope for MVP (see `PRD.md` §2.3) |

---

## 17. Known Limitations

- The backend currently persists primary state in **SQLite**, not Postgres — the chain is meant to be the ultimate source of truth once deployed, but the live request path reads/writes SQLite for speed; on-chain writes remain a secondary, best-effort step gated behind `chain.isDeployed()` until contracts are actually deployed (§16).
- Two frontends exist in this repo, both real and wired to the same live API: the Next.js/Three.js studio (`:3001`, the live UI) and a plain-HTML reference client (`public/`, API-only on `:3000` currently — its static UI is disabled).
- Job queue defaults to in-process execution; set `REDIS_URL` to enable BullMQ for real concurrent job processing.
- Confidence flags on generated drafts/images/voiceovers/videos (`confidence_flag`) tell you when there isn't enough approved history yet to trust the output as "on-voice" — treat those as first drafts.
