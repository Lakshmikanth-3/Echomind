require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env") });
const express = require("express");
const cors = require("cors");
const { randomUUID } = require("crypto");
const path = require("path");
const fs = require("fs");
const db = require("./db");
const { askMind } = require("./minds");
const { generateImage } = require("./image");
const {
  generateLocalFallbackText,
  generateLocalFallbackImage,
  generateLocalFallbackAudio,
  breakIntoScenesLocal,
} = require("./local-fallback");

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const MEDIA_DIR = path.join(__dirname, "..", "media");
const IMAGES_DIR = path.join(MEDIA_DIR, "images");
const AUDIO_DIR = path.join(MEDIA_DIR, "audio");
const VIDEO_DIR = path.join(MEDIA_DIR, "video");
fs.mkdirSync(IMAGES_DIR, { recursive: true });
fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(VIDEO_DIR, { recursive: true });
app.use("/media", express.static(MEDIA_DIR));

const CONFIDENCE_THRESHOLD = 2; // fewer than N approved examples => flag as low-confidence
const DEFAULT_FORMATS = ["x_thread", "instagram", "linkedin", "shorts_script"];
const FORMAT_LABELS = {
  x_thread: "an X (Twitter) thread of 5-7 numbered posts",
  instagram: "an Instagram caption with relevant hashtags",
  linkedin: "a LinkedIn post",
  shorts_script: "a 30-60 second Shorts/Reels script with scene directions",
};
const CONVERSATION_ALIAS = process.env.MINDS_CONVERSATION_ALIAS || "echomind-main";

// ---------- Creator (single-workspace MVP) ----------

function getOrCreateCreator() {
  let creator = db.prepare("SELECT * FROM creators LIMIT 1").get();
  if (!creator) {
    const id = randomUUID();
    db.prepare(
      "INSERT INTO creators (id, name, platforms, created_at) VALUES (?, ?, ?, ?)"
    ).run(id, "Unnamed Creator", "[]", new Date().toISOString());
    creator = db.prepare("SELECT * FROM creators WHERE id = ?").get(id);
  }
  return { ...creator, platforms: JSON.parse(creator.platforms) };
}

app.get("/api/creator", (req, res) => {
  res.json(getOrCreateCreator());
});

app.put("/api/creator", (req, res) => {
  const { name, platforms } = req.body;
  const creator = getOrCreateCreator();
  db.prepare("UPDATE creators SET name = ?, platforms = ? WHERE id = ?").run(
    name || creator.name,
    JSON.stringify(platforms || creator.platforms),
    creator.id
  );
  res.json({ ...creator, name: name || creator.name, platforms: platforms || creator.platforms });
});

// ---------- Memory helpers ----------

function allMemoryEntries(creatorId) {
  return db
    .prepare("SELECT * FROM memory_entries WHERE creator_id = ? ORDER BY created_at ASC")
    .all(creatorId);
}

function memoryVersion(creatorId) {
  return db
    .prepare("SELECT COUNT(*) AS c FROM memory_entries WHERE creator_id = ?")
    .get(creatorId).c;
}

function insertMemoryEntry(creatorId, category, content, format, sourceDraftId, modality = "text") {
  const id = randomUUID();
  const version = memoryVersion(creatorId) + 1;
  db.prepare(
    `INSERT INTO memory_entries (id, creator_id, version, category, format, content, source_draft_id, modality, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, creatorId, version, category, format || null, content, sourceDraftId || null, modality, new Date().toISOString());
  return id;
}

function selectMemoryForGeneration(creatorId, format) {
  const entries = allMemoryEntries(creatorId).filter((e) => e.modality === "text");
  const byCat = (cat) => entries.filter((e) => e.category === cat);
  const tone = byCat("tone").slice(-3);
  const banned = byCat("banned_phrase").slice(-5);
  const structures = byCat("preferred_structure").slice(-2);
  const formatApproved = entries.filter((e) => e.category === "approved_example" && e.format === format);
  const generalApproved = entries.filter((e) => e.category === "approved_example" && !e.format);
  const approved = [...formatApproved, ...generalApproved].slice(-3);
  const rejected = byCat("rejected_example").slice(-2);
  return { tone, banned, structures, approved, rejected, all: [...tone, ...banned, ...structures, ...approved, ...rejected] };
}

function approvedCountForFormat(creatorId, format, modality = "text") {
  return db
    .prepare(
      `SELECT COUNT(*) AS c FROM memory_entries
       WHERE creator_id = ? AND category = 'approved_example' AND modality = ? AND (format = ? OR format IS NULL)`
    )
    .get(creatorId, modality, format).c;
}

// ---------- Visual memory (image generation, FR-15/FR-20-23) ----------

const PLATFORM_IMAGE_LABELS = {
  x_thread: "a cover/header image for an X (Twitter) thread",
  instagram: "an Instagram feed post image",
  linkedin: "a supporting visual for a LinkedIn post",
  shorts_script: "a vertical thumbnail/cover image for a YouTube Short or Reel",
};
const PLATFORM_ASPECT_RATIO = {
  x_thread: "16:9",
  instagram: "4:5",
  linkedin: "1:1",
  shorts_script: "9:16",
};
const DEFAULT_IMAGE_PLATFORMS = ["instagram"];

function selectVisualMemoryForGeneration(creatorId, platform) {
  const entries = allMemoryEntries(creatorId).filter((e) => e.modality === "visual");
  const byCat = (cat) => entries.filter((e) => e.category === cat);
  const colors = byCat("visual_color").slice(-3);
  const typography = byCat("visual_typography").slice(-2);
  const style = byCat("visual_style").slice(-5);
  const composition = byCat("visual_composition").slice(-2);
  const formatApproved = entries.filter((e) => e.category === "approved_example" && e.format === platform);
  const generalApproved = entries.filter((e) => e.category === "approved_example" && !e.format);
  const approved = [...formatApproved, ...generalApproved].slice(-3);
  const rejected = byCat("rejected_example").slice(-2);
  return {
    colors,
    typography,
    style,
    composition,
    approved,
    rejected,
    all: [...colors, ...typography, ...style, ...composition, ...approved, ...rejected],
  };
}

// ---------- Voice memory (voice generation, FR-17/FR-31-33) ----------

function selectVoiceMemoryForGeneration(creatorId) {
  const entries = allMemoryEntries(creatorId).filter((e) => e.modality === "voice");
  const byCat = (cat) => entries.filter((e) => e.category === cat);
  const selection = byCat("voice_selection").slice(-1);
  const speed = byCat("voice_speed").slice(-2);
  const tone = byCat("voice_tone").slice(-2);
  const language = byCat("voice_language").slice(-1);
  const approved = entries.filter((e) => e.category === "approved_example").slice(-3);
  const rejected = entries.filter((e) => e.category === "rejected_example").slice(-2);
  return {
    selection,
    speed,
    tone,
    language,
    approved,
    rejected,
    all: [...selection, ...speed, ...tone, ...language, ...approved, ...rejected],
  };
}

// Voice identity has no prompt to steer (TTS takes raw narration text), so the
// one concrete lever memory can pull is which stock voice to use — the most
// recent voice_selection entry (an Edge TTS voice ID, e.g. en-US-GuyNeural) wins if one exists.
function resolveVoiceId(memory) {
  if (memory.selection.length) {
    const last = memory.selection[memory.selection.length - 1];
    return last.content.trim();
  }
  return undefined;
}

function buildImagePrompt(sourceText, platform, memory) {
  const parts = [];
  parts.push(
    `Create ${PLATFORM_IMAGE_LABELS[platform] || platform} that visually represents the ideas in the source content below, matching this creator's established visual identity.`
  );
  if (memory.colors.length) parts.push(`Preferred colors/theme: ${memory.colors.map((t) => t.content).join("; ")}`);
  if (memory.typography.length) parts.push(`Typography style: ${memory.typography.map((t) => t.content).join("; ")}`);
  if (memory.style.length) parts.push(`Visual style notes: ${memory.style.map((t) => t.content).join("; ")}`);
  if (memory.composition.length) parts.push(`Composition preferences: ${memory.composition.map((t) => t.content).join("; ")}`);
  if (memory.approved.length) {
    parts.push(`Match the feel of these previously approved images (described):\n${memory.approved.map((t) => "- " + t.content).join("\n")}`);
  }
  if (memory.rejected.length) {
    parts.push(`Avoid the qualities of these previously rejected images (described):\n${memory.rejected.map((t) => "- " + t.content).join("\n")}`);
  }
  parts.push(`Source content:\n"""\n${sourceText.slice(0, 1500)}\n"""`);
  parts.push(`Clean, professional, platform-appropriate composition. No embedded text/words in the image unless essential.`);
  return parts.join("\n\n");
}

function buildGenerationPrompt(sourceText, format, memory) {
  const parts = [];
  parts.push(`Generate ${FORMAT_LABELS[format] || format} that repurposes the source content below, written in this creator's established voice.`);
  if (memory.tone.length) parts.push(`Voice tone to use: ${memory.tone.map((t) => t.content).join("; ")}`);
  if (memory.banned.length) parts.push(`Phrases or tones to avoid: ${memory.banned.map((t) => t.content).join("; ")}`);
  if (memory.structures.length) parts.push(`Preferred structure: ${memory.structures.map((t) => t.content).join("; ")}`);
  if (memory.approved.length) {
    parts.push(`Examples of approved past output (match this style):\n${memory.approved.map((t) => "- " + t.content).join("\n")}`);
  }
  if (memory.rejected.length) {
    parts.push(`Examples of REJECTED past output (do NOT write like this):\n${memory.rejected.map((t) => "- " + t.content).join("\n")}`);
  }
  parts.push(`Source content:\n"""\n${sourceText.slice(0, 4000)}\n"""`);
  parts.push(`Return ONLY the final draft text. No preamble, no explanation, no markdown headers, no meta-commentary.`);
  return parts.join("\n\n");
}

// ---------- Content ingestion (FR-1, FR-2) ----------

app.post("/api/content", (req, res) => {
  const { raw_text, formats } = req.body;
  if (!raw_text || !raw_text.trim()) {
    return res.status(400).json({ error: "raw_text is required" });
  }
  const creator = getOrCreateCreator();
  const contentId = randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO content_items (id, creator_id, raw_text, created_at) VALUES (?, ?, ?, ?)"
  ).run(contentId, creator.id, raw_text.trim(), now);

  const plannedFormats = formats && formats.length ? formats : DEFAULT_FORMATS;
  const campaignId = randomUUID();
  db.prepare(
    `INSERT INTO campaigns (id, content_item_id, planned_formats, completed_formats, status, last_touched_at)
     VALUES (?, ?, ?, ?, 'open', ?)`
  ).run(campaignId, contentId, JSON.stringify(plannedFormats), "[]", now);

  res.json({
    content_item: { id: contentId, creator_id: creator.id, raw_text, created_at: now },
    campaign: { id: campaignId, content_item_id: contentId, planned_formats: plannedFormats, completed_formats: [], status: "open" },
  });
});

app.get("/api/content", (req, res) => {
  const creator = getOrCreateCreator();
  const items = db
    .prepare("SELECT * FROM content_items WHERE creator_id = ? ORDER BY created_at DESC")
    .all(creator.id);
  res.json(items);
});

// ---------- Generation (FR-3, FR-4) ----------

app.post("/api/content/:id/generate", async (req, res) => {
  const contentItem = db.prepare("SELECT * FROM content_items WHERE id = ?").get(req.params.id);
  if (!contentItem) return res.status(404).json({ error: "content item not found" });

  const campaign = db.prepare("SELECT * FROM campaigns WHERE content_item_id = ?").get(contentItem.id);
  const planned = JSON.parse(campaign.planned_formats);
  const completed = JSON.parse(campaign.completed_formats);
  const requestedFormats = req.body.formats && req.body.formats.length
    ? req.body.formats
    : planned.filter((f) => !completed.includes(f));

  if (!requestedFormats.length) {
    return res.status(400).json({ error: "no formats to generate; all planned formats already completed" });
  }

  const allowLocalFallback = req.body.allowLocalFallback === true;
  const results = [];
  for (const format of requestedFormats) {
    const memory = selectMemoryForGeneration(contentItem.creator_id, format);
    let draftText;
    let source = "live";
    try {
      const prompt = buildGenerationPrompt(contentItem.raw_text, format, memory);
      draftText = await askMind(CONVERSATION_ALIAS, prompt);
    } catch (err) {
      if (!allowLocalFallback) {
        results.push({ format, error: err.message });
        continue;
      }
      draftText = generateLocalFallbackText(contentItem.raw_text, format, memory);
      source = "local_fallback";
    }

    const approvedCount = approvedCountForFormat(contentItem.creator_id, format);
    const confidenceFlag = approvedCount < CONFIDENCE_THRESHOLD;
    const confidenceReason =
      source === "local_fallback"
        ? "Built locally from your source text — the live AI text service was unavailable when this was generated."
        : confidenceFlag
        ? `Limited voice data for this format (${approvedCount} approved example${approvedCount === 1 ? "" : "s"} on file) — treating as a first draft.`
        : null;

    const draftId = randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO drafts (id, content_item_id, format, text, memory_version, memory_citations, confidence_flag, confidence_reason, status, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    ).run(
      draftId,
      contentItem.id,
      format,
      draftText,
      memoryVersion(contentItem.creator_id),
      JSON.stringify(memory.all.map((m) => ({ id: m.id, category: m.category, content: m.content }))),
      confidenceFlag ? 1 : 0,
      confidenceReason,
      source,
      now
    );

    results.push(db.prepare("SELECT * FROM drafts WHERE id = ?").get(draftId));
  }

  db.prepare("UPDATE campaigns SET last_touched_at = ? WHERE id = ?").run(new Date().toISOString(), campaign.id);

  res.json({ drafts: results.map(normalizeDraft) });
});

function normalizeDraft(d) {
  if (d.error) return d;
  return { ...d, memory_citations: JSON.parse(d.memory_citations), confidence_flag: !!d.confidence_flag };
}

app.get("/api/content/:id/drafts", (req, res) => {
  const drafts = db
    .prepare("SELECT * FROM drafts WHERE content_item_id = ? ORDER BY created_at ASC")
    .all(req.params.id);
  res.json(drafts.map(normalizeDraft));
});

// ---------- Feedback loop (FR-8, FR-9) ----------

app.post("/api/drafts/:id/feedback", (req, res) => {
  const { status, note } = req.body;
  if (!["approved", "rejected", "edited"].includes(status)) {
    return res.status(400).json({ error: "status must be approved, rejected, or edited" });
  }
  const draft = db.prepare("SELECT * FROM drafts WHERE id = ?").get(req.params.id);
  if (!draft) return res.status(404).json({ error: "draft not found" });

  const contentItem = db.prepare("SELECT * FROM content_items WHERE id = ?").get(draft.content_item_id);

  db.prepare("UPDATE drafts SET status = ?, feedback_note = ? WHERE id = ?").run(status, note || null, draft.id);

  if (status === "approved") {
    insertMemoryEntry(contentItem.creator_id, "approved_example", draft.text.slice(0, 2000), draft.format, draft.id);
  } else if (status === "rejected") {
    insertMemoryEntry(contentItem.creator_id, "rejected_example", draft.text.slice(0, 2000), draft.format, draft.id);
    if (note) insertMemoryEntry(contentItem.creator_id, "banned_phrase", note, draft.format, draft.id);
  } else if (status === "edited") {
    if (note) insertMemoryEntry(contentItem.creator_id, "tone", note, draft.format, draft.id);
  }

  // continuity bookkeeping
  const campaign = db.prepare("SELECT * FROM campaigns WHERE content_item_id = ?").get(draft.content_item_id);
  if (campaign && status === "approved") {
    const completed = new Set(JSON.parse(campaign.completed_formats));
    completed.add(draft.format);
    const planned = JSON.parse(campaign.planned_formats);
    const isComplete = planned.every((f) => completed.has(f));
    db.prepare(
      "UPDATE campaigns SET completed_formats = ?, status = ?, last_touched_at = ? WHERE id = ?"
    ).run(JSON.stringify([...completed]), isComplete ? "complete" : "open", new Date().toISOString(), campaign.id);
  }

  res.json(normalizeDraft(db.prepare("SELECT * FROM drafts WHERE id = ?").get(draft.id)));
});

// ---------- Continuity / autonomous follow-up (FR-10 to FR-13) ----------

app.get("/api/campaigns/open", (req, res) => {
  const creator = getOrCreateCreator();
  const rows = db
    .prepare(
      `SELECT campaigns.*, content_items.raw_text, content_items.created_at AS content_created_at
       FROM campaigns
       JOIN content_items ON content_items.id = campaigns.content_item_id
       WHERE campaigns.status = 'open' AND content_items.creator_id = ?
       ORDER BY campaigns.last_touched_at ASC`
    )
    .all(creator.id);

  const STALE_THRESHOLD_HOURS = 4;
  const nudges = rows.map((r) => {
    const planned = JSON.parse(r.planned_formats);
    const completed = JSON.parse(r.completed_formats);
    const outstanding = planned.filter((f) => !completed.includes(f));
    const hoursOpen = (Date.now() - Date.parse(r.last_touched_at)) / 3600000;
    return {
      campaign_id: r.id,
      content_item_id: r.content_item_id,
      content_preview: r.raw_text.slice(0, 120),
      planned_formats: planned,
      completed_formats: completed,
      outstanding_formats: outstanding,
      last_touched_at: r.last_touched_at,
      hours_open: Math.round(hoursOpen * 10) / 10,
      stale: hoursOpen >= STALE_THRESHOLD_HOURS,
    };
  });

  res.json(nudges);
});

// ---------- Voice Consistency Score (FR-14) ----------

app.get("/api/content/:id/score", async (req, res) => {
  const { format } = req.query;
  const draft = db
    .prepare(
      "SELECT * FROM drafts WHERE content_item_id = ? AND format = ? ORDER BY created_at DESC LIMIT 1"
    )
    .get(req.params.id, format);
  if (!draft) return res.status(404).json({ error: "no draft found for this format" });

  const contentItem = db.prepare("SELECT * FROM content_items WHERE id = ?").get(req.params.id);
  const approved = db
    .prepare(
      `SELECT * FROM memory_entries WHERE creator_id = ? AND category = 'approved_example' AND modality = 'text' ORDER BY created_at DESC LIMIT 5`
    )
    .all(contentItem.creator_id);

  if (!approved.length) {
    return res.json({ score: null, basis: 0, reason: "No approved examples yet to compare against." });
  }

  const prompt = `Rate how closely this DRAFT matches the writing style of these APPROVED examples, on a scale of 0-100 (100 = indistinguishable style).

APPROVED EXAMPLES:
${approved.map((a) => "- " + a.content).join("\n")}

DRAFT:
"""
${draft.text}
"""

Respond with ONLY the integer score, nothing else.`;

  try {
    const reply = await askMind(CONVERSATION_ALIAS, prompt);
    const match = reply.match(/\d+/);
    const score = match ? Math.max(0, Math.min(100, parseInt(match[0], 10))) : null;
    res.json({ score, basis: approved.length });
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// ---------- Image generation (FR-20-23) ----------

app.post("/api/content/:id/images", async (req, res) => {
  const contentItem = db.prepare("SELECT * FROM content_items WHERE id = ?").get(req.params.id);
  if (!contentItem) return res.status(404).json({ error: "content item not found" });

  const platforms = req.body.platforms && req.body.platforms.length ? req.body.platforms : DEFAULT_IMAGE_PLATFORMS;
  const allowLocalFallback = req.body.allowLocalFallback === true;
  const results = [];
  for (const platform of platforms) {
    const memory = selectVisualMemoryForGeneration(contentItem.creator_id, platform);
    const prompt = buildImagePrompt(contentItem.raw_text, platform, memory);
    const aspectRatio = PLATFORM_ASPECT_RATIO[platform] || "1:1";

    let buffer, mediaType, costUsd, model, source;
    try {
      ({ buffer, mediaType, costUsd, model } = await generateImage(prompt, { aspectRatio }));
      source = "live";
    } catch (err) {
      if (!allowLocalFallback) {
        results.push({ platform, error: err.message });
        continue;
      }
      ({ buffer, mediaType } = generateLocalFallbackImage(prompt, aspectRatio));
      costUsd = 0;
      model = "local-fallback";
      source = "local_fallback";
    }

    const ext = mediaType.includes("svg") ? "svg" : mediaType.includes("png") ? "png" : mediaType.includes("webp") ? "webp" : "jpg";
    const imageId = randomUUID();
    const filename = `${imageId}.${ext}`;
    fs.writeFileSync(path.join(IMAGES_DIR, filename), buffer);

    const approvedCount = approvedCountForFormat(contentItem.creator_id, platform, "visual");
    const confidenceFlag = approvedCount < CONFIDENCE_THRESHOLD;
    const confidenceReason =
      source === "local_fallback"
        ? "Built locally — the live image generation service was unavailable when this was generated."
        : confidenceFlag
        ? `Limited visual identity data for this format (${approvedCount} approved example${approvedCount === 1 ? "" : "s"} on file) — treating as a first draft.`
        : null;

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO image_assets (id, content_item_id, platform, prompt, aspect_ratio, provider, image_url, cost_usd, memory_citations, confidence_flag, confidence_reason, status, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    ).run(
      imageId,
      contentItem.id,
      platform,
      prompt,
      aspectRatio,
      model,
      `/media/images/${filename}`,
      costUsd,
      JSON.stringify(memory.all.map((m) => ({ id: m.id, category: m.category, content: m.content }))),
      confidenceFlag ? 1 : 0,
      confidenceReason,
      source,
      now
    );

    results.push(db.prepare("SELECT * FROM image_assets WHERE id = ?").get(imageId));
  }

  res.json({ images: results.map(normalizeImage) });
});

function normalizeImage(img) {
  if (img.error) return img;
  return { ...img, memory_citations: JSON.parse(img.memory_citations), confidence_flag: !!img.confidence_flag };
}

app.get("/api/content/:id/images", (req, res) => {
  const images = db
    .prepare("SELECT * FROM image_assets WHERE content_item_id = ? ORDER BY created_at ASC")
    .all(req.params.id);
  res.json(images.map(normalizeImage));
});

app.post("/api/images/:id/feedback", (req, res) => {
  const { status, note } = req.body;
  if (!["approved", "rejected", "edited"].includes(status)) {
    return res.status(400).json({ error: "status must be approved, rejected, or edited" });
  }
  const image = db.prepare("SELECT * FROM image_assets WHERE id = ?").get(req.params.id);
  if (!image) return res.status(404).json({ error: "image not found" });

  const contentItem = db.prepare("SELECT * FROM content_items WHERE id = ?").get(image.content_item_id);
  db.prepare("UPDATE image_assets SET status = ?, feedback_note = ? WHERE id = ?").run(status, note || null, image.id);

  if (status === "approved") {
    insertMemoryEntry(contentItem.creator_id, "approved_example", image.prompt.slice(0, 2000), image.platform, image.id, "visual");
  } else if (status === "rejected") {
    insertMemoryEntry(contentItem.creator_id, "rejected_example", image.prompt.slice(0, 2000), image.platform, image.id, "visual");
    if (note) insertMemoryEntry(contentItem.creator_id, "visual_style", note, image.platform, image.id, "visual");
  } else if (status === "edited") {
    if (note) insertMemoryEntry(contentItem.creator_id, "visual_style", note, image.platform, image.id, "visual");
  }

  res.json(normalizeImage(db.prepare("SELECT * FROM image_assets WHERE id = ?").get(image.id)));
});

// ---------- Voice generation (FR-31-33) ----------

// Shorts scripts (see FORMAT_LABELS) mix spoken lines ("VO: ...") with
// bracketed scene/production directions ("[HOOK - 0:00-0:03]", "[ON-SCREEN
// TEXT]", "[CAPTION]") that are meant to be read by a video editor, not
// narrated aloud. Pull out only the VO: lines so auto-narration doesn't
// speak stage directions verbatim.
function extractNarration(scriptText) {
  const voLines = [...scriptText.matchAll(/VO:\s*([^\[]+)/g)].map((m) => m[1].trim());
  if (voLines.length) return voLines.join(" ");
  return scriptText.replace(/\[[^\]]*\]/g, " ").replace(/\s+/g, " ").trim();
}

app.post("/api/content/:id/voice", async (req, res) => {
  const contentItem = db.prepare("SELECT * FROM content_items WHERE id = ?").get(req.params.id);
  if (!contentItem) return res.status(404).json({ error: "content item not found" });

  let narrationText = req.body.text;
  let draftId = req.body.draft_id || null;
  if (!narrationText) {
    const draft = draftId
      ? db.prepare("SELECT * FROM drafts WHERE id = ? AND content_item_id = ?").get(draftId, contentItem.id)
      : db.prepare(
          "SELECT * FROM drafts WHERE content_item_id = ? AND format = 'shorts_script' ORDER BY created_at DESC LIMIT 1"
        ).get(contentItem.id);
    if (!draft) {
      return res.status(400).json({
        error: "no narration text provided and no shorts_script draft exists yet — generate one first or pass 'text' explicitly",
      });
    }
    narrationText = extractNarration(draft.text);
    draftId = draft.id;
  }

  const allowLocalFallback = req.body.allowLocalFallback === true;
  const memory = selectVoiceMemoryForGeneration(contentItem.creator_id);
  let buffer, mediaType, voiceId, model, durationMs, source;
  try {
    const { synthesizeVoice } = require("./voice");
    const requestedVoiceId = resolveVoiceId(memory);
    ({ buffer, mediaType, voiceId, model } = await synthesizeVoice(narrationText, { voiceId: requestedVoiceId }));
    // No local mp3 decoder is wired, so duration is a rough estimate from
    // word count (~150 wpm) rather than a measured value — good enough to
    // show scene-timing intent, not claimed as exact.
    const wordCount = narrationText.trim().split(/\s+/).filter(Boolean).length;
    durationMs = Math.round((wordCount / 150) * 60 * 1000);
    source = "live";
  } catch (err) {
    if (!allowLocalFallback) {
      return res.status(502).json({ error: err.message });
    }
    ({ buffer, mediaType, durationMs } = generateLocalFallbackAudio(narrationText));
    voiceId = "local-fallback";
    model = "local-fallback";
    source = "local_fallback";
  }

  try {
    const ext = mediaType.includes("wav") ? "wav" : mediaType.includes("mpeg") || mediaType.includes("mp3") ? "mp3" : "audio";
    const audioId = randomUUID();
    const filename = `${audioId}.${ext}`;
    fs.writeFileSync(path.join(AUDIO_DIR, filename), buffer);

    const approvedCount = approvedCountForFormat(contentItem.creator_id, null, "voice");
    const confidenceFlag = approvedCount < CONFIDENCE_THRESHOLD;
    const confidenceReason =
      source === "local_fallback"
        ? "Built locally — the live voice generation service was unavailable when this was generated."
        : confidenceFlag
        ? `Limited voice identity data (${approvedCount} approved example${approvedCount === 1 ? "" : "s"} on file) — treating as a first draft.`
        : null;

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO audio_assets (id, content_item_id, draft_id, source_text, voice_id, provider, audio_url, duration_ms, memory_citations, confidence_flag, confidence_reason, status, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    ).run(
      audioId,
      contentItem.id,
      draftId,
      narrationText,
      voiceId,
      model,
      `/media/audio/${filename}`,
      durationMs,
      JSON.stringify(memory.all.map((m) => ({ id: m.id, category: m.category, content: m.content }))),
      confidenceFlag ? 1 : 0,
      confidenceReason,
      source,
      now
    );

    res.json(normalizeAudio(db.prepare("SELECT * FROM audio_assets WHERE id = ?").get(audioId)));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

function normalizeAudio(a) {
  if (!a) return a;
  return { ...a, memory_citations: JSON.parse(a.memory_citations), confidence_flag: !!a.confidence_flag };
}

app.get("/api/content/:id/voice", (req, res) => {
  const audio = db
    .prepare("SELECT * FROM audio_assets WHERE content_item_id = ? ORDER BY created_at ASC")
    .all(req.params.id);
  res.json(audio.map(normalizeAudio));
});

app.post("/api/voice/:id/feedback", (req, res) => {
  const { status, note } = req.body;
  if (!["approved", "rejected", "edited"].includes(status)) {
    return res.status(400).json({ error: "status must be approved, rejected, or edited" });
  }
  const audio = db.prepare("SELECT * FROM audio_assets WHERE id = ?").get(req.params.id);
  if (!audio) return res.status(404).json({ error: "audio not found" });

  const contentItem = db.prepare("SELECT * FROM content_items WHERE id = ?").get(audio.content_item_id);
  db.prepare("UPDATE audio_assets SET status = ?, feedback_note = ? WHERE id = ?").run(status, note || null, audio.id);

  if (status === "approved") {
    insertMemoryEntry(contentItem.creator_id, "approved_example", audio.source_text.slice(0, 2000), null, audio.id, "voice");
  } else if (status === "rejected") {
    insertMemoryEntry(contentItem.creator_id, "rejected_example", audio.source_text.slice(0, 2000), null, audio.id, "voice");
    if (note) insertMemoryEntry(contentItem.creator_id, "voice_tone", note, null, audio.id, "voice");
  } else if (status === "edited") {
    if (note) insertMemoryEntry(contentItem.creator_id, "voice_tone", note, null, audio.id, "voice");
  }

  res.json(normalizeAudio(db.prepare("SELECT * FROM audio_assets WHERE id = ?").get(audio.id)));
});

// ---------- Video assembly (FR-24-30) ----------
// Real pipeline: shorts_script draft -> LLM scene breakdown -> per-scene
// image (Pollinations) + per-scene narration (Edge TTS) -> ffmpeg per-scene
// clip -> concat into a final .mp4, with a sidecar .srt. This is an
// "AI-assembled video" (script + AI images + AI voice, programmatically
// edited) -- not a generative-video model. See README §16.

function selectVideoMemoryForGeneration(creatorId) {
  const entries = allMemoryEntries(creatorId).filter((e) => e.modality === "video");
  const byCat = (cat) => entries.filter((e) => e.category === cat);
  return {
    editingStyle: byCat("video_editing_style").slice(-2),
    hookStyle: byCat("video_hook_style").slice(-2),
    captionStyle: byCat("video_caption_style").slice(-2),
    transitionStyle: byCat("video_transition_style").slice(-2),
    approved: entries.filter((e) => e.category === "approved_example").slice(-2),
    rejected: entries.filter((e) => e.category === "rejected_example").slice(-2),
    get all() {
      return [...this.editingStyle, ...this.hookStyle, ...this.captionStyle, ...this.transitionStyle, ...this.approved, ...this.rejected];
    },
  };
}

function buildSceneImagePrompt(sceneVisual, visualMemory, videoMemory) {
  const parts = [`A single video scene still frame: ${sceneVisual}`];
  if (visualMemory.colors.length) parts.push(`Preferred colors/theme: ${visualMemory.colors.map((t) => t.content).join("; ")}`);
  if (visualMemory.style.length) parts.push(`Visual style notes: ${visualMemory.style.map((t) => t.content).join("; ")}`);
  if (videoMemory.editingStyle.length) parts.push(`Editing style: ${videoMemory.editingStyle.map((t) => t.content).join("; ")}`);
  parts.push("Vertical 9:16 composition, no embedded text/words in the image.");
  return parts.join("\n");
}

app.post("/api/content/:id/video", async (req, res) => {
  const contentItem = db.prepare("SELECT * FROM content_items WHERE id = ?").get(req.params.id);
  if (!contentItem) return res.status(404).json({ error: "content item not found" });

  const draft = req.body.draft_id
    ? db.prepare("SELECT * FROM drafts WHERE id = ? AND content_item_id = ?").get(req.body.draft_id, contentItem.id)
    : db.prepare(
        "SELECT * FROM drafts WHERE content_item_id = ? AND format = 'shorts_script' ORDER BY created_at DESC LIMIT 1"
      ).get(contentItem.id);
  if (!draft) {
    return res.status(400).json({
      error: "no shorts_script draft exists yet for this content item — generate one first",
    });
  }

  const videoId = randomUUID();
  const workDir = path.join(VIDEO_DIR, videoId);
  fs.mkdirSync(workDir, { recursive: true });
  const allowLocalFallback = req.body.allowLocalFallback === true;
  let videoSource = "live";

  try {
    const { breakIntoScenes, buildSceneClip, concatClips, buildSrt } = require("./video");

    let scenePlan;
    try {
      scenePlan = await breakIntoScenes(askMind, CONVERSATION_ALIAS, draft.text);
    } catch (err) {
      if (!allowLocalFallback) throw err;
      scenePlan = breakIntoScenesLocal(draft.text);
      videoSource = "local_fallback";
    }

    const visualMemory = selectVisualMemoryForGeneration(contentItem.creator_id, "shorts_script");
    const voiceMemory = selectVoiceMemoryForGeneration(contentItem.creator_id);
    const videoMemory = selectVideoMemoryForGeneration(contentItem.creator_id);
    const voiceId = resolveVoiceId(voiceMemory);

    const scenes = [];
    const clipPaths = [];
    let cursorMs = 0;

    for (let i = 0; i < scenePlan.length; i++) {
      const scene = scenePlan[i];

      const imagePrompt = buildSceneImagePrompt(scene.visual, visualMemory, videoMemory);
      let imageBuffer, mediaType;
      try {
        ({ buffer: imageBuffer, mediaType } = await generateImage(imagePrompt, { aspectRatio: "9:16" }));
      } catch (err) {
        if (!allowLocalFallback) throw err;
        ({ buffer: imageBuffer, mediaType } = generateLocalFallbackImage(imagePrompt, "9:16"));
        videoSource = "local_fallback";
      }
      const imageExt = mediaType.includes("svg") ? "svg" : mediaType.includes("png") ? "png" : mediaType.includes("webp") ? "webp" : "jpg";
      const imagePath = path.join(workDir, `scene${i}.${imageExt}`);
      fs.writeFileSync(imagePath, imageBuffer);

      let audioBuffer, audioExt = "mp3";
      try {
        const { synthesizeVoice } = require("./voice");
        ({ buffer: audioBuffer } = await synthesizeVoice(scene.narration, { voiceId }));
      } catch (err) {
        if (!allowLocalFallback) throw err;
        ({ buffer: audioBuffer } = generateLocalFallbackAudio(scene.narration));
        audioExt = "wav";
        videoSource = "local_fallback";
      }
      const audioPath = path.join(workDir, `scene${i}.${audioExt}`);
      fs.writeFileSync(audioPath, audioBuffer);

      const clipPath = path.join(workDir, `scene${i}.mp4`);
      const durationMs = await buildSceneClip({ imagePath, audioPath, outPath: clipPath });
      clipPaths.push(clipPath);

      scenes.push({
        narration: scene.narration,
        visual: scene.visual,
        image_url: `/media/video/${videoId}/scene${i}.${imageExt}`,
        audio_url: `/media/video/${videoId}/scene${i}.${audioExt}`,
        start_ms: cursorMs,
        end_ms: cursorMs + durationMs,
      });
      cursorMs += durationMs;
    }

    const finalVideoPath = path.join(workDir, "final.mp4");
    await concatClips(clipPaths, finalVideoPath);

    const srtContent = buildSrt(scenes.map((s) => ({ narration: s.narration, startMs: s.start_ms, endMs: s.end_ms })));
    fs.writeFileSync(path.join(workDir, "captions.srt"), srtContent);

    const approvedCount = approvedCountForFormat(contentItem.creator_id, null, "video");
    const confidenceFlag = approvedCount < CONFIDENCE_THRESHOLD;
    const confidenceReason =
      videoSource === "local_fallback"
        ? "One or more scenes were built locally — a live generation service was unavailable when this was created."
        : confidenceFlag
        ? `Limited video identity data (${approvedCount} approved example${approvedCount === 1 ? "" : "s"} on file) — treating as a first draft.`
        : null;

    const memoryUsed = videoMemory.all;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO video_projects (id, content_item_id, draft_id, script, scenes, duration_ms, video_url, memory_citations, confidence_flag, confidence_reason, status, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`
    ).run(
      videoId,
      contentItem.id,
      draft.id,
      draft.text,
      JSON.stringify(scenes),
      cursorMs,
      `/media/video/${videoId}/final.mp4`,
      JSON.stringify(memoryUsed.map((m) => ({ id: m.id, category: m.category, content: m.content }))),
      confidenceFlag ? 1 : 0,
      confidenceReason,
      videoSource,
      now
    );

    res.json(normalizeVideo(db.prepare("SELECT * FROM video_projects WHERE id = ?").get(videoId)));
  } catch (err) {
    fs.rmSync(workDir, { recursive: true, force: true });
    res.status(502).json({ error: err.message });
  }
});

function normalizeVideo(v) {
  if (!v) return v;
  return {
    ...v,
    scenes: JSON.parse(v.scenes),
    memory_citations: JSON.parse(v.memory_citations),
    confidence_flag: !!v.confidence_flag,
    srt_url: v.video_url ? v.video_url.replace(/final\.mp4$/, "captions.srt") : null,
  };
}

app.get("/api/content/:id/video", (req, res) => {
  const videos = db
    .prepare("SELECT * FROM video_projects WHERE content_item_id = ? ORDER BY created_at ASC")
    .all(req.params.id);
  res.json(videos.map(normalizeVideo));
});

app.post("/api/video/:id/feedback", (req, res) => {
  const { status, note } = req.body;
  if (!["approved", "rejected", "edited"].includes(status)) {
    return res.status(400).json({ error: "status must be approved, rejected, or edited" });
  }
  const video = db.prepare("SELECT * FROM video_projects WHERE id = ?").get(req.params.id);
  if (!video) return res.status(404).json({ error: "video not found" });

  const contentItem = db.prepare("SELECT * FROM content_items WHERE id = ?").get(video.content_item_id);
  db.prepare("UPDATE video_projects SET status = ?, feedback_note = ? WHERE id = ?").run(status, note || null, video.id);

  if (status === "approved") {
    insertMemoryEntry(contentItem.creator_id, "approved_example", video.script.slice(0, 2000), null, video.id, "video");
  } else if (status === "rejected") {
    insertMemoryEntry(contentItem.creator_id, "rejected_example", video.script.slice(0, 2000), null, video.id, "video");
    if (note) insertMemoryEntry(contentItem.creator_id, "video_editing_style", note, null, video.id, "video");
  } else if (status === "edited") {
    if (note) insertMemoryEntry(contentItem.creator_id, "video_editing_style", note, null, video.id, "video");
  }

  res.json(normalizeVideo(db.prepare("SELECT * FROM video_projects WHERE id = ?").get(video.id)));
});

// ---------- Session diff (FR-15) ----------

app.get("/api/content/:id/diff", (req, res) => {
  const { format } = req.query;
  const drafts = db
    .prepare("SELECT * FROM drafts WHERE content_item_id = ? AND format = ? ORDER BY created_at ASC")
    .all(req.params.id, format);
  res.json(drafts.map(normalizeDraft));
});

// ---------- Memory graph (FR-17) ----------

app.get("/api/memory-graph", (req, res) => {
  const creator = getOrCreateCreator();
  const entries = allMemoryEntries(creator.id);
  const drafts = db
    .prepare(
      `SELECT drafts.* FROM drafts
       JOIN content_items ON content_items.id = drafts.content_item_id
       WHERE content_items.creator_id = ?`
    )
    .all(creator.id);
  const images = db
    .prepare(
      `SELECT image_assets.* FROM image_assets
       JOIN content_items ON content_items.id = image_assets.content_item_id
       WHERE content_items.creator_id = ?`
    )
    .all(creator.id);
  const audio = db
    .prepare(
      `SELECT audio_assets.* FROM audio_assets
       JOIN content_items ON content_items.id = audio_assets.content_item_id
       WHERE content_items.creator_id = ?`
    )
    .all(creator.id);
  const videos = db
    .prepare(
      `SELECT video_projects.* FROM video_projects
       JOIN content_items ON content_items.id = video_projects.content_item_id
       WHERE content_items.creator_id = ?`
    )
    .all(creator.id);

  const nodes = [
    ...entries.map((e) => ({
      id: e.id,
      type: "memory",
      category: e.category,
      modality: e.modality,
      label: e.content.slice(0, 60),
      format: e.format,
      created_at: e.created_at,
    })),
    ...drafts.map((d) => ({
      id: d.id,
      type: "draft",
      category: "draft",
      modality: "text",
      label: `${d.format} draft`,
      format: d.format,
      created_at: d.created_at,
    })),
    ...images.map((img) => ({
      id: img.id,
      type: "image",
      category: "image",
      modality: "visual",
      label: `${img.platform} image`,
      format: img.platform,
      created_at: img.created_at,
    })),
    ...audio.map((a) => ({
      id: a.id,
      type: "audio",
      category: "audio",
      modality: "voice",
      label: "voiceover",
      format: null,
      created_at: a.created_at,
    })),
    ...videos.map((v) => ({
      id: v.id,
      type: "video",
      category: "video",
      modality: "video",
      label: "assembled video",
      format: null,
      created_at: v.created_at,
    })),
  ];

  const edges = [];
  for (const d of drafts) {
    const citations = JSON.parse(d.memory_citations || "[]");
    for (const c of citations) {
      edges.push({ from: c.id, to: d.id });
    }
  }
  for (const img of images) {
    const citations = JSON.parse(img.memory_citations || "[]");
    for (const c of citations) {
      edges.push({ from: c.id, to: img.id });
    }
  }
  for (const a of audio) {
    const citations = JSON.parse(a.memory_citations || "[]");
    for (const c of citations) {
      edges.push({ from: c.id, to: a.id });
    }
  }
  for (const v of videos) {
    const citations = JSON.parse(v.memory_citations || "[]");
    for (const c of citations) {
      edges.push({ from: c.id, to: v.id });
    }
  }

  res.json({ nodes, edges });
});

// ── SIWE Authentication ───────────────────────────────────────────────────────
const { generateNonce, verifySiwe } = require('./auth');
const { addJob, getJob } = require('./worker');
const chain = require('./chain');

app.get('/api/auth/nonce', (req, res) => {
  const address = req.query.address;
  if (!address) return res.status(400).json({ error: 'address required' });
  const nonce = generateNonce(address);
  res.json({ nonce });
});

app.post('/api/auth/verify', async (req, res) => {
  try {
    const { message, signature } = req.body;
    const result = await verifySiwe(message, signature);
    res.json(result);
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

// ── Job Queue ─────────────────────────────────────────────────────────────────
app.post('/api/jobs', async (req, res) => {
  try {
    const { type, data } = req.body;
    if (!type || !data) return res.status(400).json({ error: 'type and data required' });
    const jobId = await addJob(type, data);
    res.json({ jobId, status: 'queued' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/jobs/:id', (req, res) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json(job);
});

// ── On-Chain Endpoints ────────────────────────────────────────────────────────
app.get('/api/chain/status', (req, res) => {
  res.json({
    deployed: chain.isDeployed(),
    contracts: chain.isDeployed() ? chain.deployments.contracts : null,
    network: 'polygon-amoy'
  });
});

app.get('/api/chain/creator/:address', async (req, res) => {
  try {
    const result = await chain.getCreator(req.params.address);
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

const { startAutopilot, getAutopilotStatus } = require("./autopilot");

app.get("/api/autopilot/status", (req, res) => {
  res.json(getAutopilotStatus());
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`EchoMind server listening on http://localhost:${PORT}`);
    startAutopilot(db, { port: PORT });
  });
}

module.exports = app;
