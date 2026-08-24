# PRD: EchoMind — Persistent Multimodal Brand-Voice Content Agent

**Hackathon:** Creative Minds Jam #1: Hong Kong (DoraHacks × Minds by Animoca Brands)
**Track:** Content Repurposing Across Platforms
**Submission Deadline:** August 28, 2026, 23:59 HKT
**Document Status:** v3.1 — updated same-day (Aug 24, 2026) after real implementation work began on image generation. Supersedes v3.0's assumption that Section 9 items 7/9/12 were still fully open — they are now partially resolved, see Sections 6.3 and 9 below. That constraint is not cosmetic: it directly shapes what in this document can honestly be MVP versus what must be Phase 2/Future (see Section 15, "MVP vs FUTURE," and Section 9, Open Decisions). Every `[NEED FROM YOU]` tag that is still unresolved remains open and is now more urgent with 4 days left.

---

## 0. How to Use This Document

Every section below describes a **real, working build** — nothing here should be implemented as a mock, simulator, hardcoded sample, or fallback stub. This rule now explicitly extends beyond text to **images, video, and voice**: a generated image must come from a real image-generation API call, a generated voiceover must come from a real text-to-speech call, and an assembled video must be a real, playable video file produced from real generated assets — not a static mockup, a stock asset, or a progress bar that completes without doing work.

Wherever the system needs something only the project owner can supply (accounts, API keys, provider choice, budget ceiling, consent policy, real brand assets), it is flagged `[NEED FROM YOU]`. Development on that component should not start until the real value is supplied. **If a real integration cannot be finished and verified with real credentials before the deadline, the correct move is to mark it "Planned / Integration Required" in Section 15 and cut it from the live demo — not to fake it.** This is more consequential now than in v2.0: the temptation to fake a video or a voice clip under time pressure is much higher than the temptation to fake a paragraph of text, and judges scoring "Minds Integration Depth" and "Execution & Completeness" will be looking specifically for this.

---

## 1. Problem Statement

Content creators produce one piece of long-form content and must manually repurpose it into platform-specific formats — and increasingly, platform-specific *media*: a LinkedIn post is text, but an Instagram Reel or YouTube Short needs a script, visuals, a voice, and an edited video. Existing AI tools are **stateless** (no memory of the creator's voice) and typically **single-modality** (a text generator, or a separate image generator, or a separate voice tool — never one system that remembers a creator's full identity across all of them).

**Core insight the product must prove (expanded for v3.0):** an agent that remembers a creator's voice *and* their visual identity *and* their preferred narration style — and applies all three consistently, across sessions, without being re-told — is categorically more valuable than either a stateless generator or a disconnected toolbox of separate AI apps. The judging rubric (Memory, Continuity, Autonomous follow-up) rewards this; v3.0 extends the "same idea, proven" logic from text alone to **text + image + video + voice**, while keeping the requirement that every claim of persistence be demonstrable, not asserted.

---

## 2. Goals

### 2.1 Hackathon Goals

- Demonstrate measurable, visible improvement in output quality **across all generated modalities** (not just text) due to persistent memory.
- Demonstrate continuity across a **multi-asset, multi-modal campaign** (e.g., a Shorts video with an unapproved voiceover resumes correctly in session 2).
- Demonstrate autonomous follow-up that understands the state of **every asset type**, not just text drafts.
- Demonstrate causal transparency for **every modality**: which memory entries (text, visual, video, or voice) shaped a specific generated asset.
- Ship a working, demoable product with a real repository, real demo video, and real documentation by the deadline.
- Give judges a real, live account with genuine prior sessions across multiple modalities (scope of what modalities appear in that account depends on what is actually built real — see Section 15).

### 2.2 Product Goals (beyond the hackathon)

- Reduce a creator's *full production* time per piece of long-form content — not just the writing, but the visual and video production that today requires separate tools.
- Increase brand consistency (voice, visual, and audio) across platforms over time.
- Build toward eligibility for the Minds Investment Programme (up to $250,000).

### 2.3 Non-Goals (explicitly out of scope, v3.0)

This section **replaces** the v2.0 non-goals list, which said "video/audio generation (text-only for MVP)." That is no longer true and must not appear anywhere else in this document — video and voice generation are now in scope, but with a specific, honest boundary:

- **Full cinematic/generative AI video** (text-to-video models like Runway, Pika, or Sora producing native motion footage) is **out of scope for the hackathon MVP by default**, because it requires a provider decision, a budget, and integration time this document cannot assume are available in 4 days. It is Phase 2 unless Section 9's provider decision is made immediately and time allows (see Section 15). What **is** in scope for MVP is a **real, non-generative video assembly pipeline**: real AI-generated images per scene + a real AI voiceover + real programmatic assembly (e.g., via `ffmpeg`) into an actual playable video file with captions. This is a genuinely real, working video output — it is just not the same thing as a generative video model, and the demo and this document must never blur that distinction.
- **Voice cloning of a specific person's voice** is out of scope unless that person (the creator) has given explicit, recorded consent to clone their own voice (see Section 20). Cloning any third-party voice without consent is not permitted under any circumstance.
- **Automated publishing** to social platforms remains out of scope for MVP by default (same reasoning as v2.0: real per-platform OAuth apps and review processes cannot realistically be built and verified in the remaining time) — unless Section 9's decision explicitly opts in.
- **Multilingual repurposing** is a Future capability (Section 6), not MVP or Phase 2, unless real demand and time reprioritize it.
- **Multi-tenant SaaS** (many creators, billing, auth-for-many-users) remains out of scope — MVP targets a single creator's workspace.
- **Multi-agent critic architecture** remains deliberately deferred (unchanged from v2.0).

### 2.4 Product Principle (Non-Negotiable)

EchoMind's unique selling point is **persistent memory + multimodal repurposing together**, not multimodal generation alone. Every feature in this document must answer *"how does this creator want content to look, sound, and feel?"* — not merely *"how do we generate an image/video/voice clip?"* A feature that generates good media but ignores or doesn't update the creator's identity memory is off-strategy, even if impressive in isolation. When scope must be cut under time pressure (Section 15), cut breadth of generation before cutting depth of memory — a text-only output that correctly cites and evolves memory is more on-thesis than a flashy video that doesn't.

---

## 3. Users & Personas

**Primary user for the hackathon submission:** `[NEED FROM YOU]` (unchanged from v2.0 — still unresolved as of this revision). A real creator, their real platform handles, and consent to use their real content in the public demo/repo are still required before Week-equivalent build work can start on anything creator-specific.

New for v3.0: if the creator wants their **visual identity** (colors, logo, typography) and/or **voice identity** (a reference sample, or explicit consent to synthesize a voice in their name/style) reflected in the product, those real assets are also needed up front:
- `[NEED FROM YOU]`: Real brand visual assets (logo file, color hex codes if known, 2–3 example images/thumbnails the creator already likes) — or explicit confirmation to start from a sensible default style and let feedback shape it from zero, per FR-30.
- `[NEED FROM YOU]`: Confirmation of whether any voice generation should attempt to sound like the creator specifically (requires their explicit consent and a real reference sample) or use a generic/stock AI voice with a chosen style (no consent issue, faster to ship).

**Secondary user (unchanged): hackathon judges**, given a real seeded account (Section 10.1). Their first five minutes matter for how legible the memory system is — now across four modalities instead of one, which raises the bar on empty-state and labeling design (see FR-46, dashboard, and NFR-6).

---

## 4. Functional Requirements

### 4.1 Multimodal Content Ingestion

- **FR-1**: User can submit source content as pasted text (transcript, blog post, long-form article). *(Implemented in v2.0; unchanged.)*
- **FR-2**: System stores the raw source content with a content-item ID and timestamp. *(Implemented in v2.0; unchanged.)*
- **FR-3 (new)**: User can upload a document file (`.txt`/`.md`/`.docx`/`.pdf`) as source content; the system extracts and stores the real text content. **MVP if time allows; otherwise Phase 2** — see Section 15.
- **FR-4 (new)**: User can submit a YouTube URL; the system fetches the real transcript via a real transcript-extraction integration (e.g., YouTube's caption/transcript API, or a real third-party transcript service) and stores it as source content. **This must use a real API call that returns the actual video's transcript — not a placeholder.** If no such integration is wired by the deadline, this input option is disabled in the UI, not faked. **Phase 2 by default; MVP only if a provider is confirmed and integrated with real credentials.**
- **FR-5 (new)**: User can upload an image as *supporting context* (e.g., an existing thumbnail or brand reference) that the content-understanding step (4.2) and image generation step (4.6) can reference. **Phase 2.**
- **FR-6 (new)**: User can upload a video or audio file as supporting source context, with real transcription (e.g., real speech-to-text) if text extraction from it is needed. **Future** — not planned for MVP or Phase 2 given the added storage, processing, and cost surface.
- **NFR (ingestion)**: Every ingestion path listed as MVP or Phase 2 above must be visibly labeled in the UI as either "Supported" or "Planned / Integration Required" (FR-44). A disabled/greyed-out button is acceptable; a button that silently does nothing or fakes success is not.

### 4.2 Content Understanding

- **FR-7 (new)**: Before generation, the system runs a real LLM call (via the same Minds integration used for generation) that summarizes the source content's key ideas, tone, and structure, and identifies concrete visual moments suitable for image/video generation (e.g., "784 input neurons," "a 28x28 pixel grid," "weights and biases as a grid of green/red pixels" — real examples pulled from the source, not generic stock suggestions). This output feeds the Content Repurposing Plan (4.3) and the storyboard step of Video Generation (4.7).
- **FR-8 (new)**: The understanding step's output (key ideas, suggested visual moments) is persisted alongside the content item so it can be reused for regeneration and citation, and is visible to the user before generation proceeds — this is what "Understanding content" means in the generation progress UI (FR-45).

### 4.3 Content Repurposing Plan

- **FR-9 (new)**: Given a content item, the selected platforms, and the selected output types (Section 4 in the accompanying spec — text/image/video/voice), the system produces an explicit **plan**: a list of `{platform, output_type}` pairs to generate, each with a status of `PENDING`. This plan is what a `Campaign` tracks (Section 6.6) and is shown to the user before generation starts (Step 5, FR-47).
- **FR-10 (new)**: The plan determines which real generator(s) are invoked (Section 6.10, Generation Router) — e.g., requesting a LinkedIn carousel invokes both the text generator and the image generator; requesting a Shorts video invokes all four.

### 4.4 Text Generation *(carried over from v2.0, functionally unchanged)*

- **FR-11**: Given a content item and a format, the system generates a platform-specific text draft in the creator's established voice, using the same memory-retrieval mechanism as v2.0 (FR-17–FR-19).
- **FR-12**: Each draft is persisted with its source content item, the memory version used, and a timestamp.
- **FR-13**: Supported text outputs at MVP: X thread, individual X posts, Instagram caption + hashtags, LinkedIn post, Shorts/Reels script. Carousel *text* content (per-slide copy) is MVP; carousel *design* is covered under Image Generation (4.6).

### 4.5 Brand Identity Memory (Text, Visual, Video, Voice)

This expands v2.0's single "Persistent Brand-Voice Memory" (its old FR-5–FR-7) into four parallel identity domains. **The underlying storage mechanism is unchanged and deliberately not duplicated per domain**: all domains write to the same append-only `MemoryEntry` log (Section 6.6), distinguished by `category`, so that FR-16 (memory citations) and the live memory graph (FR-oo, carried from v2.0) continue to work uniformly across modalities without four separate citation systems.

- **FR-14 (Text Identity — carried over)**: tone descriptors, banned/avoided phrases, preferred structures, approved/rejected text examples, platform-specific style notes.
- **FR-15 (Visual Identity — new)**: preferred colors, typography style, image/illustration style, logo/brand-asset references, preferred composition, aspect ratios per platform, background style, character/avatar style if applicable. Default starting point if the creator supplies nothing (per Section 3): a neutral "minimal modern" style that the feedback loop (4.10) then refines — the system must never claim a fabricated brand identity as if the creator specified it.
- **FR-16 (Video Identity — new)**: editing style, intro/outro style, caption style, transition style, target scene duration, hook style.
- **FR-17 (Voice Identity — new)**: selected AI voice, language, accent, speaking speed, tone, emotion. If voice cloning is ever enabled (Section 20), the specific consented voice reference is also part of this identity, with an explicit consent record.
- **FR-18**: All four identity domains are retrieved automatically at the start of every generation call relevant to that domain — the creator never re-explains their voice, visual style, or narration preference in a new session (carried over from v2.0 FR-6, now domain-general).
- **FR-19**: All identity updates are incremental (append/refine), never overwritten wholesale, across all four domains — this is what lets the system demonstrate identity evolution across sessions, in any modality (carried over from v2.0 FR-7, now domain-general).

### 4.6 Image Generation *(new)*

- **FR-20**: Given a content item, a platform, and an image-eligible output type (social image, carousel slide, thumbnail concept, cover image), the system builds an image-generation prompt that incorporates (a) the content-understanding output's suggested visual moments (FR-7) and (b) the creator's Visual Identity memory (FR-15), and sends it to a real image-generation API (provider: `[NEED FROM YOU]`, see Section 6.3).
- **FR-21**: Each generated image is persisted as an `ImageAsset` (Section 6.6) with its prompt, resolved style parameters, aspect ratio, provider, and a real, retrievable image URL (Section 6.8, Media Storage) — never a hardcoded/stock image standing in for a real generation call.
- **FR-22**: The image-generation prompt and its resulting `ImageAsset` are linked to whichever `MemoryEntry` (visual-category) rows were used, for citation (extends FR-16/citation mechanism from v2.0 to the visual domain).
- **FR-23**: Aspect ratio is selected per platform automatically from Visual Identity defaults (16:9 YouTube, 9:16 Shorts/Reels, 1:1 or 4:5 Instagram) unless the user overrides it in Step 4 (Brand Settings).

### 4.7 Video Generation *(new — the largest new capability; scope is intentionally split into what's realistically real for MVP and what is not)*

The real, MVP-eligible pipeline is:

```
SOURCE → SCRIPT → SCENE BREAKDOWN → PER-SCENE IMAGE (FR-20) → VOICE-OVER (FR-27) → PROGRAMMATIC ASSEMBLY (ffmpeg) → CAPTIONS/SUBTITLES → FINAL VIDEO FILE
```

- **FR-24**: Given a Shorts/Reels script (from 4.4), the system breaks it into scenes (hook, 3–6 body scenes, closing line), each with an on-screen visual description — this is a real LLM call, structured output, not a hardcoded template.
- **FR-25**: Each scene's visual description is sent to the real image generator (FR-20) to produce a per-scene still image reflecting the creator's Visual Identity.
- **FR-26**: The full script (all scenes concatenated) is sent to the real voice generator (4.8) to produce a single narration audio track.
- **FR-27**: The per-scene images and the narration audio are assembled into a real video file using a real, deterministic assembly step (e.g., `ffmpeg`: each scene's image is shown for a duration proportional to its portion of the narration, synced to the audio track). Captions/subtitles are burned in or provided as a `.srt` file generated from the narration script's known timing.
- **FR-28**: This assembled output is a genuinely real, playable video — it is **not** a generative-video-model output and must be labeled as "AI-assembled video" (script + AI images + AI voice, programmatically edited) rather than implying the motion/footage itself was AI-generated, to avoid overclaiming to judges or users.
- **FR-29 (Phase 2/Future)**: True generative video (a text-to-video model producing native AI motion footage per scene, replacing the still-image-per-scene approach) is **not MVP**. It requires a specific provider decision, budget approval, and integration time this document does not assume exists (Section 9). If greenlit with time to spare, it slots in at the "PER-SCENE IMAGE" step above, replacing static images with generated clips.
- **FR-30**: The user can preview each scene (its image, its portion of the script, its slice of narration) before or after assembly, and can request regeneration of a single scene without regenerating the whole video (avoids re-spending on scenes that already work).

### 4.8 Voice Generation *(new)*

- **FR-31**: Given narration text (a Shorts script, or any text draft the user chooses to narrate), the system sends it to a real text-to-speech API (provider: `[NEED FROM YOU]`, see Section 6.5) using the creator's Voice Identity (FR-17): language, accent, speed, tone/emotion, and voice selection.
- **FR-32**: The resulting audio is persisted as an `AudioAsset` (Section 6.6) with a real, retrievable audio URL, its resolved voice parameters, and duration.
- **FR-33**: If voice *cloning* (synthesizing a voice modeled on the creator's own voice, rather than choosing from stock AI voices) is ever implemented, it requires: (a) an explicit, recorded consent action from the creator authorizing cloning of their own voice, stored with a timestamp, and (b) a hard block against submitting any other person's voice sample for cloning. This is a hard product requirement, not a suggestion — see Section 20.
- **FR-34 (Future)**: Emotion/tone control beyond what the base TTS provider exposes (e.g., fine-grained prosody control) is a future capability, dependent on provider support.

### 4.9 Multilingual Content *(Future — explicitly not MVP or Phase 2)*

- **FR-35 (Future)**: Given an approved draft, generate equivalent drafts in other languages (e.g., Tamil, Hindi, Telugu, Malayalam, Kannada) that preserve brand voice, humor, hooks, and CTAs rather than performing a literal translation. This requires real LLM calls per language and is deferred until the core single-language multimodal pipeline is proven.

### 4.10 Multimodal Feedback Loop

- **FR-36**: For any generated asset — text draft, image, video, or audio — the user can submit real feedback: approve, reject, or edit-with-note, where the note is free text describing what to change (extends v2.0 FR-8 to all four asset types).
- **FR-37**: Feedback is written back into the appropriate identity domain's `MemoryEntry` rows (extends v2.0 FR-9): a text note ("too formal") becomes a Text Identity entry; an image note ("use a cleaner background") becomes a Visual Identity entry; a video note ("make the first 3 seconds more engaging") becomes a Video Identity entry (hook style); a voice note ("speak slightly faster") becomes a Voice Identity entry (speed). This routing must be explicit and deterministic based on which asset type the feedback was left on — not inferred loosely from note text alone.
- **FR-38**: Approved assets of any type become citable "approved example" memory for their domain, exactly as approved text drafts do in v2.0 (FR-8/FR-9), so future generations in that domain can reference real prior approved output.

### 4.11 Continuity Across Sessions

- **FR-39**: A `Campaign` (Section 6.6) tracks the full set of planned assets across all requested platforms and modalities for one content item — not just text formats as in v2.0.
- **FR-40**: If fewer than the planned number of assets have reached `APPROVED` status, the campaign is `open`. On the next session, the agent resumes the open campaign automatically, surfacing the remaining assets first, grouped by modality (e.g., "2 text drafts and 1 video still need review") — extends v2.0 FR-10/FR-11.

### 4.12 Autonomous Follow-Up

- **FR-41**: On the trigger mechanism chosen in Section 9 (unchanged decision from v2.0, still open), the agent checks for open campaigns older than a configurable threshold and surfaces a nudge, now asset-aware: e.g., "Your LinkedIn post is waiting for approval," "Your Shorts video has been generated but the voice-over is not approved," "Your Instagram image was rejected — regenerate it?", "You have 3 unfinished assets from your latest campaign," "Your campaign is ready to publish." This requires the follow-up logic to read per-asset status (`PENDING`/`GENERATING`/`READY`/`APPROVED`/`REJECTED`/`FAILED`/`PUBLISHED`), not just a single campaign-level flag.
- **FR-42**: This check must run as a real scheduled process or real session-start trigger (unchanged requirement from v2.0 FR-13) — not a manually-triggered "pretend" background job.

### 4.13 Memory Transparency (all modalities)

- **FR-43 (extends v2.0 FR-16)**: Every generated asset of any type displays which specific stored memory entries (from any of the four identity domains) were used to produce it.
- **FR-44 (extends v2.0 FR-17)**: The live memory graph includes nodes for all four identity domains and for every asset type (text draft, image, video, audio), with edges showing which memory shaped which asset.
- **FR-45 (extends v2.0 FR-18)**: Confidence flagging applies per domain and per platform independently — e.g., a creator may have 5 approved text examples (high confidence) but 0 approved images (flagged low-confidence) for the same platform. The threshold proposal from v2.0 (fewer than 2 approved examples triggers the flag) applies per domain.

### 4.14 Dashboard

- **FR-46**: Real, computed metrics (never hardcoded): Total Content, Drafts Created, Voice Consistency Score, **Visual Consistency Score** (new — same cosine-similarity-style approach as text, applied to image embeddings if/when an embeddings model for images is selected, `[NEED FROM YOU]`), Videos Generated, Images Generated, Voiceovers Generated, Time Saved (a real, disclosed estimation method — not an arbitrary number), Active Campaigns, Pending Reviews.
- **FR-47 (Create Content workflow)**: A 5-step wizard — Source → Choose Platforms → Choose Output Types (Text/Image/Video/Voice, each independently toggleable) → Brand Settings (editable, pre-filled from current identity memory) → Generate, with real, step-accurate progress reporting (Understanding content → Applying brand memory → Creating content plan → Generating text → Generating visuals → Generating voice → Assembling video → Ready for review). **A step is only shown as complete when its real operation has actually succeeded**; a failed step shows `FAILED` with a retry option (Section 19), not a silently-skipped checkmark.
- **FR-48 (Content Result page)**: Tabbed view — Text | Images | Video | Voice | Publish. Each tab supports, per asset: preview, edit (text)/edit prompt (image), regenerate, approve, reject, feedback. The Video tab additionally shows duration, per-scene breakdown, the script, the voice used, and captions, with per-scene regeneration.

### 4.15 Publishing

- **FR-49 (unchanged in spirit from v2.0 FR non-goal, now explicit)**: Publishing is a separate layer, gated entirely behind real, working OAuth/API integration per platform. The UI may show "Ready to Publish," but the publish action is disabled (not faked) until a real integration exists and the user explicitly confirms. See Section 9 for the in/out-of-scope decision, which remains **default: out of scope for MVP**.

---

## 5. Non-Functional Requirements

- **NFR-1 (No mocking, extended to all modalities):** Every external dependency (Minds API, LLM API, image API, video assembly, voice/TTS API, embeddings, database, media storage) must be a real, live integration using real credentials before the feature is considered done. A feature blocked on missing credentials/provider decisions is marked **Blocked** in Section 15, not stubbed, faked, or simulated.
- **NFR-2 (Reliability for demo):** The full demo flow (ingest → understand → generate text+image+voice+video → feedback → session 2 recall/continuity → autonomous nudge → citation → diff) must run end-to-end with real data at least twice successfully before recording the final demo video.
- **NFR-3 (Latency, per modality):** Text draft generation: under ~20s (unchanged target from v2.0; current real measurement is closer to ~35s and should be revisited — see engineering note in Section 8). Image generation: target under ~30s per image. Voice generation: target under ~20s for a Shorts-length script. Video assembly: target under ~2 minutes for a 30–60s short (dominated by per-scene image generation + assembly, not by a generative video model).
- **NFR-4 (Data integrity):** No memory write, media asset write, or campaign-state write may silently fail; failures must be surfaced to the user, not swallowed — extends v2.0 NFR-4 to media tables.
- **NFR-5 (Security):** See Section 20 in full; summary: real API keys only in environment variables, never in the repo or exposed to the frontend; signed/private URLs for generated media where the storage provider supports it; explicit consent required for any voice cloning; basic copyright/permission acknowledgment required for any uploaded third-party content (Section 4.1, FR-5/FR-6, when built).
- **NFR-6 (Judge legibility):** Unchanged principle from v2.0, now a harder bar: a judge with no prior context should understand, within ~5 minutes of unguided exploration of the seeded account, that outputs across **all modalities actually generated** are driven by real, inspectable, growing memory — not just text. Empty states and labeling (FR-44/FR-47) must make clear which modalities are live versus "Planned / Integration Required" so judges are never confused about what's real.
- **NFR-7 (Cost transparency, new):** Before any paid multimedia generation (image, voice, or especially a full video assembly involving several image calls plus a TTS call), the system shows a real estimated cost based on the actual provider's published pricing for the operation about to run, and requires explicit user confirmation before proceeding if the estimated cost exceeds a configurable threshold (Section 19).
- **NFR-8 (Failure handling, new):** Any generation call (text, image, voice, or assembly) that fails, times out, or errors must transition that asset to `FAILED` status with the real error surfaced to the user, and must **not** auto-retry silently or indefinitely (Section 19). The user explicitly triggers a retry.

---

## 6. Technical Architecture

### 6.1 Minds Integration (core requirement — highest judging weight, unchanged priority from v2.0)

- Platform: Minds by Animoca Brands (`hellominds.ai`).
- `[NEED FROM YOU]`: Minds account + API credentials — same unresolved item as v2.0.
- **Resolved (v3.1, by decision, not by verified docs):** an automated check against `hellominds.ai/docs` was inconclusive (the site is JS-rendered and didn't yield real API documentation via fetch). Rather than block on that, the project owner decided to proceed on the assumption that Minds is **text-only** and to integrate a separate image provider (Section 6.3). If Minds turns out to have native image/video/voice capability, revisit this — but it is no longer a blocker.
- `[NEED FROM YOU]`: Confirm whether Minds' persistence API natively exposes which memory records were used in a call (needed for FR-43 across all domains) or must be logged manually on the backend, as it currently is for text (v2.0 decision, carried forward — the current implementation logs citations manually in the app's own database, which is confirmed to work and should be extended to the new asset types rather than re-decided).

### 6.2 LLM Provider (text generation, content understanding, scene breakdown)

Unchanged from v2.0: `[NEED FROM YOU]` which LLM API, or confirmation that Minds' own runtime is sufficient. **Status: implemented and verified working** via the Minds Messaging API (real end-to-end tested) for text generation, voice-consistency scoring, and can be reused for FR-7 (content understanding) and FR-24 (scene breakdown) without a new provider decision.

### 6.3 Image Generation Provider

**Resolved (v3.1):** OpenRouter's Images API (`POST https://openrouter.ai/api/v1/images`), model `bytedance-seed/seedream-5-0-lite`, real per-image cost of **$0.035** (confirmed against OpenRouter's live pricing endpoint, not estimated). Supports `aspect_ratio` natively (`16:9`, `9:16`, `1:1`, `4:5`, etc.), which maps directly onto FR-23's per-platform aspect ratio requirement. Key stored as `OPENROUTER_API_KEY` in `.env` (real key added by the project owner).

**Implementation status: code complete, verified wired to the real API, but zero real images generated yet.** `server/src/image.js` implements the real HTTP call (this is the concrete `ImageGenerator` from 6.9); `POST /api/content/:id/images` and `POST /api/images/:id/feedback` are implemented and reachable; `image_assets` table exists. A real end-to-end test call was made against the live API and returned a real `402 Insufficient credits` — **the OpenRouter account has never had credits purchased.** The failure was handled correctly per NFR-8: no fake image, no DB row, no file written, the real provider error surfaced to the caller. This is the current, honest state — not "Implemented," but "Implemented, blocked on account funding," which is a meaningfully different and much smaller gap than "provider undecided."

`[NEED FROM YOU]`: add credits to the OpenRouter account (https://openrouter.ai/settings/credits) — at $0.035/image, even $5 covers ~140 real generations, comfortably enough for development and the judge demo. Nothing else is needed to unblock FR-20.

Storage note: generated images are written to real files under `server/media/images/` and served via a new Express static route (`/media/...`) — this satisfies "real, not mocked" for MVP, but is **not** the signed/expiring-URL object storage NFR-5 describes; it's a plain local filesystem, fine for a single-server hackathon demo, not production-grade. Section 6.7's `[NEED FROM YOU]` (real object storage provider) remains open for anything beyond the demo.

### 6.4 Video Generation / Assembly Approach

Two distinct things must not be conflated (see FR-27–FR-29):
1. **Video assembly (MVP-eligible):** deterministic, real, and does not require a new AI provider decision beyond the image and voice providers already needed — implemented with a real media-processing tool (e.g., `ffmpeg`) run on the backend, combining real `ImageAsset` files and a real `AudioAsset` file into a real `.mp4`, with burned-in or sidecar captions. This is genuinely real software, not a placeholder, and is achievable in the remaining timeline if image and voice providers are wired first.
2. **Generative video (Phase 2/Future):** requires `[NEED FROM YOU]` provider decision, budget approval, and is not assumed available for this hackathon's MVP.

### 6.5 Voice Generation Provider

`[NEED FROM YOU]`: which text-to-speech API. Same evaluation approach as 6.3 — check Minds' native capability first, otherwise pick a real TTS provider with clear per-character or per-minute pricing, wire a real key, and confirm voice/language/accent options actually match what Section 4.8 promises before claiming it done.

### 6.6 Backend & Data Model

- Language/framework: **Node.js + Express, already implemented** (carried over from v2.0; this decision is resolved and should not be revisited). Current implementation uses `better-sqlite3` for storage.
- **New: an async job/queue mechanism for media generation.** Text generation already takes ~35s per call (measured); image/voice/video-assembly calls will take longer and cannot block a single HTTP request the way current text generation does. The generation endpoint should enqueue work per asset and let the client poll or receive updates for per-asset status, rather than holding one long-lived request open for an entire multi-modal plan. This is a real architectural change from v2.0 and should be scoped explicitly in Section 8's remaining-time plan.
- Scheduled jobs (if Section 9's Option A is chosen for autonomous follow-up): unchanged from v2.0.

**Data Model (v3.0, full schema):**

```
Creator
- id
- name
- platforms[]

ContentItem
- id
- creator_id
- raw_text
- source_type            (new: pasted_text | document | youtube_url | image | video | audio)
- understanding_summary   (new: output of FR-7, persisted so it isn't re-computed silently)
- created_at

Draft                     (existing, text outputs)
- id
- content_item_id
- format
- text
- memory_version_id
- memory_citations[]
- confidence_flag
- confidence_reason
- status                  (PENDING | GENERATING | READY | APPROVED | REJECTED | FAILED | PUBLISHED)
- feedback_note
- created_at

ImageAsset                (new)
- id
- content_item_id
- platform
- prompt
- style                   (resolved Visual Identity params used)
- aspect_ratio
- provider
- image_url
- memory_citations[]
- confidence_flag
- status
- feedback_note
- created_at

VideoProject              (new)
- id
- content_item_id
- script
- scenes[]                ({ text, image_asset_id, start_ms, end_ms }[])
- voice_id                (references AudioAsset used for narration)
- duration_ms
- status
- final_video_url
- memory_citations[]
- feedback_note
- created_at

AudioAsset                (new)
- id
- content_item_id
- voice_id
- language
- speed
- tone
- provider
- audio_url
- memory_citations[]
- status
- feedback_note
- created_at

MemoryEntry                (existing mechanism, categories extended)
- id
- creator_id
- version
- category                (tone | banned_phrase | preferred_structure | approved_example | rejected_example
                            | visual_color | visual_typography | visual_style | visual_composition | visual_aspect_ratio
                            | video_editing_style | video_hook_style | video_caption_style | video_transition_style
                            | voice_selection | voice_speed | voice_tone | voice_language)
- modality                 (IMPLEMENTED, v3.1: text | visual | video | voice — added as a real column, not
                            just inferred from category prefix. Necessary because "approved_example" and
                            "rejected_example" are shared across all domains; without an explicit modality
                            field, a visual approval could leak into text-generation prompts. Existing rows
                            were migrated with modality='text'.)
- format                   (platform/output-type this entry is scoped to, if any)
- content
- source_draft_id          (or source_asset_id — see implementation note below)
- created_at

BrandIdentityMemory         (new — derived rollup, NOT a second source of truth)
- creator_id
- text_preferences          (materialized summary of current tone/banned_phrase/etc. MemoryEntry rows)
- visual_preferences        (materialized summary of current visual_* MemoryEntry rows)
- video_preferences          (materialized summary of current video_* MemoryEntry rows)
- voice_preferences          (materialized summary of current voice_* MemoryEntry rows)
- approved_examples[]
- rejected_examples[]
- version
- updated_at

Campaign
- id
- content_item_id
- planned_assets[]          ({ platform, output_type }[] — replaces v2.0's flat planned_formats[])
- completed_asset_ids[]
- status                    (open | complete)
- last_touched_at
```

**Implementation note (important, to avoid a real class of bugs):** `BrandIdentityMemory` must be treated as a **cached rollup** rebuilt from `MemoryEntry`, not an independently-writable second source of truth. If both tables can be written directly and independently, they will drift, and citations (FR-43) will disagree with the "current" identity shown in Brand Settings (Step 4). Write path is always: append to `MemoryEntry` → recompute the affected creator's `BrandIdentityMemory` row. Never write `BrandIdentityMemory` directly from a feedback event.

`source_draft_id` on `MemoryEntry` should be generalized to a polymorphic `source_asset_id` + `source_asset_type` pair now that feedback can originate from a `Draft`, `ImageAsset`, `VideoProject`, or `AudioAsset` (FR-37).

### 6.7 Media Storage

`[NEED FROM YOU]`: real object storage provider for generated images, audio, and video files (e.g., a real S3-compatible bucket, or a storage add-on from the chosen hosting provider). Must support either signed/expiring URLs or an equivalent access-control mechanism (NFR-5) so generated media isn't publicly guessable/enumerable if it shouldn't be.

### 6.8 Frontend

- Framework: React + Tailwind (unchanged proposal from v2.0, still `[NEED FROM YOU]`/confirm). New surfaces required: the 5-step Create Content wizard (FR-47), the tabbed Content Result page (FR-48), an expanded Dashboard (FR-46), and per-asset review controls across all four modalities.
- Media playback: a real `<video>`/`<audio>` player against the real signed URLs from 6.7 — not a static screenshot standing in for playback.

### 6.9 Provider Abstraction

To avoid coupling the product to one vendor per modality, define explicit interfaces and implement the MVP's chosen provider behind each:

```
interface TextGenerator {
  generate(prompt, options): Promise<{ text, providerMeta }>
}

interface ImageGenerator {
  generate(prompt, { aspectRatio, style }): Promise<{ imageUrl, providerMeta }>
}

interface VoiceGenerator {
  synthesize(text, { voiceId, language, speed, tone }): Promise<{ audioUrl, durationMs, providerMeta }>
}

interface VideoAssembler {
  assemble(scenes: { imageUrl, audioSliceUrl, startMs, endMs }[], captions): Promise<{ videoUrl, durationMs }>
}
```

Each interface has exactly one concrete implementation at MVP (Section 15 names which). The abstraction's value is making a future provider swap (e.g., replacing the video assembler with a true generative-video provider in Phase 2) a contained change, not a rewrite.

### 6.10 Generation Router / Orchestration Agent

Updated architecture diagram:

```
FRONTEND
  ↓
API / BACKEND
  ↓
ORCHESTRATION AGENT           (reads the Content Repurposing Plan, FR-9)
  ↓
CONTENT UNDERSTANDING          (FR-7, real LLM call)
  ↓
BRAND IDENTITY MEMORY           (FR-14–FR-19, retrieval + citation)
  ↓
GENERATION ROUTER
  ├── TextGenerator            (Minds/LLM — implemented)
  ├── ImageGenerator           (provider: NEED FROM YOU)
  ├── VideoAssembler           (ffmpeg-based, MVP-eligible once image+voice exist)
  └── VoiceGenerator           (provider: NEED FROM YOU)
  ↓
MEDIA STORAGE                  (NEED FROM YOU)
  ↓
DATABASE
  ↓
REVIEW DASHBOARD                (FR-46–FR-48)
  ↓
PUBLISHING APIs                 (gated, default out of scope — Section 9)
```

The orchestration agent's only job is to read the plan and invoke the correct generator(s) per requested `{platform, output_type}` pair — it does not itself contain generation logic, keeping each generator swappable per 6.9.

---

## 7. Judging Criteria Mapping (v3.0)

| Criterion | How EchoMind Addresses It | Real Evidence Required |
|---|---|---|
| Minds Integration Depth | Memory persists and evolves via real Minds API calls across real sessions, now across text/visual/video/voice identity domains; every asset cites the specific memories that shaped it; confidence is flagged honestly per domain when memory is thin | Live demo of Session 1 vs Session N recall across at least two modalities, plus the memory citation panel |
| Creator-Economy Problem Fit | Solves real, full-production repurposing fatigue (not just writing) for a real creator | Real source content from the real creator; real generated image/voice/video, not stock assets |
| Innovation & Creativity | Voice *and* Visual Consistency Scores, session diff view, live growing memory graph across four domains, and a genuinely assembled short video from real generated parts | Real computed scores and real graph data, not fixed display values; a real playable video file |
| Execution & Completeness | Full working flow across whichever modalities are actually real per Section 15 — ingest → understand → generate → feedback → recall → continuity → autonomous nudge → citation → diff | End-to-end run with real data, twice, before recording; judges can verify live |
| Viability & Scalability | Clear extension path (generative video, multilingual, real publishing, provider swaps via the abstraction layer in 6.9) | Documented in Section 13 |

---

## 8. Milestones & Timeline

**The v2.0 week-by-week timeline is now moot** — as of this document's date (Aug 24, 2026), the original Week 1–4 plan's calendar dates have already passed relative to a 4-day runway to the Aug 28 deadline. Rather than leave a stale, contradictory schedule in this document, it is replaced with a **compressed remaining-time plan** scoped to what Section 15 marks as real MVP.

| Day | Focus | Hard Dependency |
|---|---|---|
| Day 1 (Aug 24, today) | **In progress.** Image provider decided (OpenRouter) and real key added. `image_assets` table + `MemoryEntry.modality` migration shipped. `POST /api/content/:id/images` and `POST /api/images/:id/feedback` implemented, real API call verified reaching OpenRouter (returned a genuine 402 — account has no credits). Remaining today: add OpenRouter credits, verify one real generated image end-to-end, build the frontend Images section. Voice/TTS provider decision not yet started. | OpenRouter credits (only remaining blocker for images) |
| Day 2 (Aug 25) | Confirm image generation is demo-solid (multiple real images, feedback loop verified, memory graph shows image nodes). Only then start FR-31 (voice generation) end-to-end with a real API call, per the "prove one modality before spreading" principle (Section 2.4). | Day 1's image feature fully verified working |
| Day 3 (Aug 26) | Implement FR-24–FR-28 (scene breakdown → assembly pipeline) using the image/voice work from Day 2. This is the highest-risk item on the timeline — if it slips, cut it to Phase 2 rather than fake it (Section 15). Update dashboard (FR-46) and Content Result tabs (FR-48). | Day 2 complete |
| Day 4 (Aug 27) | Full end-to-end dry runs (NFR-2, twice), autonomous follow-up across asset types (FR-41), record demo video, finalize seeded judge account (Section 10.1), finalize README/docs. | Days 1–3 complete; no new features started this day |
| Aug 28 | Submission | — |

**Engineering note carried from real testing:** text-draft generation currently measures ~35s per call against the live Minds API, exceeding the ~20s NFR-3 target. This predates the v3.0 scope and should be revisited (e.g., parallelizing independent per-format calls) since the new async job architecture (6.6) needed for media generation anyway is a natural place to also fix this.

---

## 9. Open Decisions Requiring Real Input

Carried forward from v2.0 (still unresolved unless noted) plus new v3.0 items:

1. `[NEED FROM YOU]` Team composition, GitHub usernames, roles — **unresolved**.
2. `[NEED FROM YOU]` Hosting provider for backend + database + media storage + (optionally) scheduled jobs — **unresolved, now more urgent** since media storage (6.7) depends on it.
3. `[NEED FROM YOU]` Whether autonomous publishing is in scope — **default: out of scope**, unchanged recommendation.
4. `[NEED FROM YOU]` Repository name/visibility/org — **unresolved**.
5. `[NEED FROM YOU]` Student Prize eligibility — **unresolved**.
6. Multi-agent critic architecture — **deliberately deferred**, unchanged.
7. **Resolved (v3.1):** Image generation provider — OpenRouter, `bytedance-seed/seedream-5-0-lite` (see 6.3). Code is built and wired to the real API. Remaining blocker is account credits, not the decision itself.
8. `[NEED FROM YOU]` Voice/TTS provider — see 6.5. Still fully open; nothing in Section 4.8/4.7 can start without this. **Not yet started as of v3.1** (image generation was prioritized first per item 12's original recommendation).
9. **Resolved by decision (v3.1):** Minds' native multimodal capability could not be confirmed from public docs (fetch was inconclusive — the site is JS-rendered). Decision: proceed assuming text-only, use OpenRouter for images (6.1, 6.3). Not re-verified against an authenticated builder dashboard — low risk to revisit later, not worth blocking on.
10. `[NEED FROM YOU]` Cost ceiling / budget for paid media generation calls during development and during the judging period. **Partially informed for images**: $0.035/image confirmed real, so a small budget (e.g. $5–10) goes a long way; still open for voice/TTS pricing once a provider is chosen.
11. `[NEED FROM YOU]` Voice cloning: confirm whether it is wanted at all for this submission. Default recommendation unchanged: **no** — use a stock AI voice with a chosen style (FR-17).
12. **Resolved (v3.1):** given the 4-day runway, image generation was confirmed as the priority modality and implementation started same-day. **Current real status: code complete and verified reaching the live API; blocked only on OpenRouter account credits** (item 7/Section 6.3) — this is a funding gap, not an engineering or decision gap. Voice and video assembly remain explicitly deprioritized stretch goals, unstarted, consistent with the original recommendation to prove one modality fully before spreading into others.

---

## 10. Demo Plan

### 10.1 Live judge demo account

Unchanged requirement from v2.0: a real, seeded account with genuine prior sessions, real memory history (now spanning whichever modalities are actually real per Section 15), and at least one open multi-modal campaign in progress. `[NEED FROM YOU]`: confirm this stays live through judging and approve the real seeded content.

### 10.2 Demo Video Plan (1.5–2 min)

1. (0:00–0:15) Problem statement; show the real creator and their real original content.
2. (0:15–0:30) Paste/upload the real transcript into EchoMind.
3. (0:30–0:45) EchoMind runs content understanding and retrieves brand memory (visibly, on screen).
4. (0:45–1:00) Generate: X, Instagram, LinkedIn, Shorts script (text — proven reliable).
5. (1:00–1:15) Generate whichever of image / voice / assembled video are real per Section 15 at recording time — **do not show a modality that isn't genuinely working**; if only image generation made it, show only that, clearly labeled.
6. (1:15–1:30) Show the final Shorts/Reel preview if the video pipeline is real; otherwise show the image + text outputs together.
7. (1:30–1:45) Reject/edit one asset with real feedback (e.g., "voice is too slow" or "image is too busy," whichever modality is real) and show memory updating live.
8. (1:45–2:00) Open a second session: show voice/visual/text identity remembered (whichever are real), unfinished campaign resumed, autonomous nudge surfaced, mention the live judge account and Minds Investment Programme interest.

This must be recorded against the **actual running product with real data** — no staged/fake screens, and no modality shown that isn't genuinely implemented.

---

## 11. Security (Section 20 requirements, consolidated)

- Real API keys (Minds, LLM, image, voice, storage) live only in environment variables, never committed, never exposed to the frontend bundle.
- Signed/private URLs for generated media where the storage provider supports expiring links.
- Explicit, recorded user consent required before any voice-cloning attempt (FR-33); hard block on cloning a voice that is not the creator's own.
- Basic copyright/permission acknowledgment required at upload time for any third-party image/video/audio used as supporting context (FR-5/FR-6, if/when built) — the user affirms they have rights to use it.
- Secure media storage with access control (6.7), not a public-by-default bucket.
- No publishing action executes without a real, connected OAuth integration and explicit per-post user confirmation (FR-49).

---

## 12. Cost & Failure Handling (Section 19 requirements, consolidated)

- Before any paid generation call above a configurable cost threshold, show a real estimated cost (based on the actual provider's pricing) and require explicit confirmation (NFR-7).
- Track usage/spend per creator so the dashboard (FR-46) and the owner can see real cumulative cost, not just per-call estimates.
- Any failed generation call moves the asset to `FAILED` with the real error message surfaced — no silent infinite retry (NFR-8). Retry is a manual, user-initiated action.
- Timeouts are explicit and configurable per generator (text ~90s per the existing Minds polling implementation; image/voice/assembly need their own tuned timeouts once a provider is chosen).

---

## 13. Post-Hackathon Viability Notes

- Add real generative video (Phase 2/Future, Section 6.4) once a provider and budget are confirmed.
- Add multilingual repurposing (Section 4.9) preserving brand voice per language.
- Add real multi-platform OAuth publishing once validated.
- Add multi-creator/team accounts with real auth.
- Expand the provider abstraction (6.9) to support multiple simultaneous providers per modality (e.g., let the creator pick between two image styles from two different providers).
- Explore Minds Investment Programme application using this submission as initial product evidence, now with a stronger multimodal proof point if Sections 4.6–4.8 land for the hackathon.

---

## 14. Summary of All Items Currently Blocking Development

- [ ] Real creator identity + consent + real content sample (Section 3)
- [ ] Real brand visual assets or explicit "start from default" confirmation (Section 3)
- [ ] Voice-identity direction: stock AI voice vs. creator's own cloned voice with consent (Section 3, Section 9 item 11)
- [ ] Minds account + API credentials + confirmed persistence API + confirmed native multimodal capability (Section 6.1, Section 9 item 9)
- [ ] Confirmed cognition boost status (carried from v2.0, unresolved)
- [x] LLM provider + API key — **resolved/implemented** (Minds Messaging API, verified working end-to-end)
- [x] Image generation provider + API key — **resolved: OpenRouter, `bytedance-seed/seedream-5-0-lite`; code implemented and verified reaching the real API (Section 6.3)**
- [ ] **OpenRouter account credits** — new, more specific blocker replacing the old "provider undecided" item. A real `402 Insufficient credits` was returned on test; add funds at https://openrouter.ai/settings/credits to unblock FR-20 immediately.
- [ ] Voice/TTS provider + API key (Section 6.5, Section 9 item 8) — **blocks Section 4.8 and the voice half of 4.7; not started**
- [ ] Embeddings provider + API key for Visual Consistency Score, if pursued (Section 6, FR-46)
- [ ] Hosting provider + real media storage provider (Section 6.7, Section 9 item 2)
- [ ] Cost ceiling / budget confirmation for paid media generation (Section 9 item 10)
- [ ] Team member GitHub usernames/roles (Section 9 item 1)
- [ ] Autonomous publishing in/out of scope decision — **default: out of scope** (Section 9 item 3)
- [ ] Repository name/visibility/org (Section 9 item 4)
- [ ] Student prize eligibility check (Section 9 item 5)
- [ ] Multi-agent critic — stretch or dropped (Section 9 item 6, unchanged: deferred)
- [x] Realistic scope call on Sections 4.6–4.8 given the 4-day runway (Section 9 item 12) — **resolved: image generation prioritized, in progress**
- [ ] Confirmation that a live judge demo account can stay accessible through judging (Section 10.1)

**Current single highest-leverage blocker: OpenRouter account credits.** Everything else needed for a real, demoable image-generation feature (provider choice, code, DB schema, API endpoints, error handling) is done. Once credits are added, the next step is verifying a real generated image end-to-end and building the frontend Images section — voice/TTS remains the next modality after that, not yet started.

---

## 15. MVP vs FUTURE

This is the authoritative scope classification for every capability described above. Nothing in Sections 4–14 should be read as "committed" unless it appears as **MVP** here. Where a cell says "Implemented," it has been built and verified against a real API in this codebase already; everything else is a plan, not a claim.

### Text (existing product surface)

| Capability | Status | Provider | API Required | Input | Output | Cost | Storage | Auth | Failure Handling |
|---|---|---|---|---|---|---|---|---|---|
| Text repurposing (X/Instagram/LinkedIn/Shorts script) | **MVP — Implemented** | Minds Messaging API | Yes, live, verified | Raw text | Platform-specific draft text | Per-message, within existing Minds usage | SQLite (`Draft`) | Minds API key, server-side only | Polling with timeout; verified reply-matching fix in place |
| Voice Consistency Score | **MVP — Implemented** | Minds Messaging API (LLM self-rating) | Yes, live, verified | Draft + approved examples | 0–100 score | Per-message | SQLite | Minds API key | Returns `null`/reason if no approved examples exist |
| Memory citations / live memory graph (text) | **MVP — Implemented** | Internal (app database) | N/A | Generation calls | Citation list + graph JSON | None | SQLite | N/A | N/A |
| Document upload ingestion | **Phase 2** | TBD (`[NEED FROM YOU]`) | Text-extraction library or API | `.txt`/`.pdf`/`.docx` | Extracted text | Low/none | N/A | N/A | Reject unsupported formats explicitly |
| YouTube URL transcript ingestion | **Phase 2** | TBD (`[NEED FROM YOU]`) | Real transcript API | YouTube URL | Extracted transcript | Per-call, provider-dependent | N/A | Provider API key | Explicit error if no transcript available; never fabricate one |

### Image

| Capability | Status | Provider | API Required | Input | Output | Cost | Storage | Auth | Failure Handling |
|---|---|---|---|---|---|---|---|---|---|
| Social image / cover / thumbnail generation | **MVP — Code Implemented, Blocked on Account Credits** | OpenRouter, `bytedance-seed/seedream-5-0-lite` (resolved, Section 6.3) | Yes — real image-gen API, wired and verified reaching the live endpoint | Prompt (source content + Visual Identity memory, FR-15/FR-20) | Real image file at a real `/media/...` URL | **$0.035/image, real (confirmed via provider's live pricing endpoint)** — pre-generation cost estimate/threshold confirmation (NFR-7) not yet built | Implemented: local disk under `server/media/images/`, served via Express static route — real, but not the signed-URL object store NFR-5 describes (fine for demo, not production) | `OPENROUTER_API_KEY`, server-side only, real key present in `.env` | **Verified for real**: a live test call returned a genuine `402 Insufficient credits`; handled correctly — no fake image, no DB row, no file written |
| Carousel slide images | **Phase 2** | Same provider | Same | Per-slide prompt | Multiple image URLs | Multiplies per-image cost | Same | Same | Same |
| Visual Consistency Score | **Phase 2** | `[NEED FROM YOU]` embeddings provider | Yes | Image + approved examples | 0–100-style score | Per-embedding call | N/A | Provider key | Returns "no baseline yet" if no approved examples |
| Uploaded image as supporting context | **Phase 2** | N/A (ingestion only) | N/A | Uploaded file | Stored reference | Storage only | Object storage | Copyright ack at upload | Reject if no ack given |

### Video

| Capability | Status | Provider | API Required | Input | Output | Cost | Storage | Auth | Failure Handling |
|---|---|---|---|---|---|---|---|---|---|
| Scene breakdown from script | **MVP (stretch, per Section 9 item 12)** | Minds/LLM (existing) | Already resolved | Shorts script | Structured scene list | Per-message | SQLite | Existing | Same as text generation |
| Per-scene image generation | **MVP (stretch)** | Same as Image section above | Same | Scene description | Image URL | Per-image × scene count | Object storage | Same | Same |
| Voice-over narration | **MVP (stretch)** | See Voice section below | Same | Full script | Audio URL | Per Voice section | Object storage | Same | Same |
| Video assembly (ffmpeg: images + audio + captions → .mp4) | **MVP (stretch)** | Self-hosted `ffmpeg`, no new API | Compute only | Images + audio + timing | Real `.mp4` file | Compute/hosting only | Object storage | N/A | `FAILED` if assembly errors; never present a partial file as final |
| True generative video (text-to-video model) | **Phase 2 / Future — "Planned / Integration Required"** | `[NEED FROM YOU]` | Yes, not selected | Scene description | Native AI video clip | High, provider-dependent | Object storage | Provider key | N/A until selected |

### Voice

| Capability | Status | Provider | API Required | Input | Output | Cost | Storage | Auth | Failure Handling |
|---|---|---|---|---|---|---|---|---|---|
| Text-to-speech narration (stock AI voice, style-controlled) | **MVP (stretch, per Section 9 item 12)** | `[NEED FROM YOU]` | Yes — real TTS API | Script text + Voice Identity | Real audio URL | Per-character/minute, provider-dependent — estimate shown pre-generation | Object storage | Provider API key | `FAILED` + manual retry |
| Voice cloning of the creator's own voice | **Future (only if Section 9 item 11 opts in)** | `[NEED FROM YOU]` | Yes, plus explicit consent flow | Reference sample + consent record | Cloned-style audio | Provider-dependent, typically higher | Object storage, consent record retained | Explicit recorded consent required | Hard-blocked without consent |
| Multilingual voice-over | **Future** | Same as TTS, language-dependent | Same | Translated script (Section text/Multilingual) | Audio per language | Multiplies per language | Object storage | Same | Same |

### Multilingual Text

| Capability | Status | Provider | API Required | Input | Output | Cost | Storage | Auth | Failure Handling |
|---|---|---|---|---|---|---|---|---|---|
| Tone-preserving translation to Tamil/Hindi/Telugu/Malayalam/Kannada | **Future** | Minds/LLM (existing) | Already resolved if pursued | Approved draft | Translated draft per language | Per-message × language count | SQLite | Existing | Same as text generation |

### Publishing

| Capability | Status | Provider | API Required | Input | Output | Cost | Storage | Auth | Failure Handling |
|---|---|---|---|---|---|---|---|---|---|
| Real OAuth publish to X/Instagram/LinkedIn/YouTube/TikTok | **Out of scope by default (Section 9 item 3); Phase 2 only if explicitly opted in** | Per-platform official APIs | Yes, per platform | Approved asset | Live post/video on the real platform | Platform API terms, no direct $ cost typically | N/A | Real OAuth per platform, per user | Never simulate a successful publish; surface real API errors |

**Rule for this table going forward:** a row only moves from Phase 2/Future to MVP, or from "stretch" to unconditional MVP, once its provider decision is made *and* a real, credentialed integration is verified working — matching NFR-1. Until then, the corresponding UI affordance is labeled "Planned / Integration Required," never hidden silently and never faked.
