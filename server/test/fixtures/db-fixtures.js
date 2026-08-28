// Direct-DB insert helpers used ONLY for cheap test *setup* (getting a row
// into a known state fast) — actual test assertions should go through the
// real HTTP API wherever the architecture allows it, per the suite's own
// rule. Mirrors server/src/db.js's exact column set.
const { randomUUID } = require("crypto");

function nowIso() {
  return new Date().toISOString();
}

function insertCreator(db, overrides = {}) {
  const row = {
    id: overrides.id || randomUUID(),
    name: overrides.name || "Test Creator",
    platforms: JSON.stringify(overrides.platforms || []),
    created_at: overrides.created_at || nowIso(),
  };
  db.prepare("INSERT INTO creators (id, name, platforms, created_at) VALUES (?, ?, ?, ?)").run(
    row.id,
    row.name,
    row.platforms,
    row.created_at
  );
  return { ...row, platforms: JSON.parse(row.platforms) };
}

function insertContentItem(db, creatorId, overrides = {}) {
  const row = {
    id: overrides.id || randomUUID(),
    creator_id: creatorId,
    raw_text: overrides.raw_text || "Fixture source content about a fictional test topic.",
    created_at: overrides.created_at || nowIso(),
  };
  db.prepare("INSERT INTO content_items (id, creator_id, raw_text, created_at) VALUES (?, ?, ?, ?)").run(
    row.id,
    row.creator_id,
    row.raw_text,
    row.created_at
  );
  return row;
}

function insertCampaign(db, contentItemId, overrides = {}) {
  const row = {
    id: overrides.id || randomUUID(),
    content_item_id: contentItemId,
    planned_formats: JSON.stringify(overrides.planned_formats || ["x_thread"]),
    completed_formats: JSON.stringify(overrides.completed_formats || []),
    status: overrides.status || "open",
    // Callers can back-date this directly (e.g. Date.now() - 5*3600000) to
    // simulate a stale campaign without any clock-mocking library — the
    // real /api/campaigns/open endpoint computes hoursOpen from this column
    // at request time, so a genuinely old timestamp produces a genuinely
    // real stale=true response.
    last_touched_at: overrides.last_touched_at || nowIso(),
  };
  db.prepare(
    `INSERT INTO campaigns (id, content_item_id, planned_formats, completed_formats, status, last_touched_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(row.id, row.content_item_id, row.planned_formats, row.completed_formats, row.status, row.last_touched_at);
  return { ...row, planned_formats: JSON.parse(row.planned_formats), completed_formats: JSON.parse(row.completed_formats) };
}

function insertMemoryEntry(db, creatorId, overrides = {}) {
  const version = db
    .prepare("SELECT COUNT(*) AS c FROM memory_entries WHERE creator_id = ?")
    .get(creatorId).c + 1;
  const row = {
    id: overrides.id || randomUUID(),
    creator_id: creatorId,
    version: overrides.version || version,
    category: overrides.category || "tone",
    format: overrides.format || null,
    content: overrides.content || "Fixture memory content.",
    source_draft_id: overrides.source_draft_id || null,
    modality: overrides.modality || "text",
    created_at: overrides.created_at || nowIso(),
  };
  db.prepare(
    `INSERT INTO memory_entries (id, creator_id, version, category, format, content, source_draft_id, modality, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(row.id, row.creator_id, row.version, row.category, row.format, row.content, row.source_draft_id, row.modality, row.created_at);
  return row;
}

function insertDraft(db, contentItemId, overrides = {}) {
  const row = {
    id: overrides.id || randomUUID(),
    content_item_id: contentItemId,
    format: overrides.format || "x_thread",
    text: overrides.text || "Fixture draft text.",
    memory_version: overrides.memory_version || 0,
    memory_citations: JSON.stringify(overrides.memory_citations || []),
    confidence_flag: overrides.confidence_flag ? 1 : 0,
    confidence_reason: overrides.confidence_reason || null,
    status: overrides.status || "pending",
    feedback_note: overrides.feedback_note || null,
    created_at: overrides.created_at || nowIso(),
  };
  db.prepare(
    `INSERT INTO drafts (id, content_item_id, format, text, memory_version, memory_citations, confidence_flag, confidence_reason, status, feedback_note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    row.id,
    row.content_item_id,
    row.format,
    row.text,
    row.memory_version,
    row.memory_citations,
    row.confidence_flag,
    row.confidence_reason,
    row.status,
    row.feedback_note,
    row.created_at
  );
  return { ...row, memory_citations: JSON.parse(row.memory_citations), confidence_flag: !!row.confidence_flag };
}

function insertImageAsset(db, contentItemId, overrides = {}) {
  const row = {
    id: overrides.id || randomUUID(),
    content_item_id: contentItemId,
    platform: overrides.platform || "instagram",
    prompt: overrides.prompt || "Fixture image prompt.",
    aspect_ratio: overrides.aspect_ratio || "4:5",
    provider: overrides.provider || "pollinations/flux",
    image_url: overrides.image_url || "/media/images/fixture.jpg",
    cost_usd: overrides.cost_usd ?? 0,
    memory_citations: JSON.stringify(overrides.memory_citations || []),
    confidence_flag: overrides.confidence_flag ? 1 : 0,
    confidence_reason: overrides.confidence_reason || null,
    status: overrides.status || "pending",
    feedback_note: overrides.feedback_note || null,
    created_at: overrides.created_at || nowIso(),
  };
  db.prepare(
    `INSERT INTO image_assets (id, content_item_id, platform, prompt, aspect_ratio, provider, image_url, cost_usd, memory_citations, confidence_flag, confidence_reason, status, feedback_note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    row.id,
    row.content_item_id,
    row.platform,
    row.prompt,
    row.aspect_ratio,
    row.provider,
    row.image_url,
    row.cost_usd,
    row.memory_citations,
    row.confidence_flag,
    row.confidence_reason,
    row.status,
    row.feedback_note,
    row.created_at
  );
  return { ...row, memory_citations: JSON.parse(row.memory_citations), confidence_flag: !!row.confidence_flag };
}

function insertAudioAsset(db, contentItemId, overrides = {}) {
  const row = {
    id: overrides.id || randomUUID(),
    content_item_id: contentItemId,
    draft_id: overrides.draft_id || null,
    source_text: overrides.source_text || "Fixture narration text.",
    voice_id: overrides.voice_id || "en-US-GuyNeural",
    provider: overrides.provider || "edge-tts",
    audio_url: overrides.audio_url || "/media/audio/fixture.mp3",
    duration_ms: overrides.duration_ms ?? 5000,
    memory_citations: JSON.stringify(overrides.memory_citations || []),
    confidence_flag: overrides.confidence_flag ? 1 : 0,
    confidence_reason: overrides.confidence_reason || null,
    status: overrides.status || "pending",
    feedback_note: overrides.feedback_note || null,
    created_at: overrides.created_at || nowIso(),
  };
  db.prepare(
    `INSERT INTO audio_assets (id, content_item_id, draft_id, source_text, voice_id, provider, audio_url, duration_ms, memory_citations, confidence_flag, confidence_reason, status, feedback_note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    row.id,
    row.content_item_id,
    row.draft_id,
    row.source_text,
    row.voice_id,
    row.provider,
    row.audio_url,
    row.duration_ms,
    row.memory_citations,
    row.confidence_flag,
    row.confidence_reason,
    row.status,
    row.feedback_note,
    row.created_at
  );
  return { ...row, memory_citations: JSON.parse(row.memory_citations), confidence_flag: !!row.confidence_flag };
}

function insertVideoProject(db, contentItemId, overrides = {}) {
  const row = {
    id: overrides.id || randomUUID(),
    content_item_id: contentItemId,
    draft_id: overrides.draft_id || null,
    script: overrides.script || "Fixture script.",
    scenes: JSON.stringify(overrides.scenes || []),
    duration_ms: overrides.duration_ms ?? 10000,
    video_url: overrides.video_url || "/media/video/fixture/final.mp4",
    memory_citations: JSON.stringify(overrides.memory_citations || []),
    confidence_flag: overrides.confidence_flag ? 1 : 0,
    confidence_reason: overrides.confidence_reason || null,
    status: overrides.status || "pending",
    feedback_note: overrides.feedback_note || null,
    created_at: overrides.created_at || nowIso(),
  };
  db.prepare(
    `INSERT INTO video_projects (id, content_item_id, draft_id, script, scenes, duration_ms, video_url, memory_citations, confidence_flag, confidence_reason, status, feedback_note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    row.id,
    row.content_item_id,
    row.draft_id,
    row.script,
    row.scenes,
    row.duration_ms,
    row.video_url,
    row.memory_citations,
    row.confidence_flag,
    row.confidence_reason,
    row.status,
    row.feedback_note,
    row.created_at
  );
  return { ...row, scenes: JSON.parse(row.scenes), memory_citations: JSON.parse(row.memory_citations), confidence_flag: !!row.confidence_flag };
}

// Composite fixture for creator-isolation tests (see unit/creator-scoping.test.js):
// seeds two fully independent creator workspaces, each with a content item
// and memory entries across every modality/category pair, so a single call
// gives isolation tests real data to prove queries never cross-contaminate.
function seedTwoCreatorWorkspaces(db) {
  const creatorA = insertCreator(db, { name: "Creator A" });
  const creatorB = insertCreator(db, { name: "Creator B" });
  const contentA = insertContentItem(db, creatorA.id, { raw_text: "Creator A's private source content." });
  const contentB = insertContentItem(db, creatorB.id, { raw_text: "Creator B's private source content." });

  const memoryA = [
    insertMemoryEntry(db, creatorA.id, { category: "tone", content: "Creator A tone: casual", modality: "text" }),
    insertMemoryEntry(db, creatorA.id, { category: "approved_example", content: "Creator A approved text", modality: "text" }),
    insertMemoryEntry(db, creatorA.id, { category: "visual_style", content: "Creator A visual: minimal", modality: "visual" }),
  ];
  const memoryB = [
    insertMemoryEntry(db, creatorB.id, { category: "tone", content: "Creator B tone: formal", modality: "text" }),
    insertMemoryEntry(db, creatorB.id, { category: "approved_example", content: "Creator B approved text", modality: "text" }),
    insertMemoryEntry(db, creatorB.id, { category: "visual_style", content: "Creator B visual: bold", modality: "visual" }),
  ];

  return { creatorA, creatorB, contentA, contentB, memoryA, memoryB };
}

module.exports = {
  insertCreator,
  insertContentItem,
  insertCampaign,
  insertMemoryEntry,
  insertDraft,
  insertImageAsset,
  insertAudioAsset,
  insertVideoProject,
  seedTwoCreatorWorkspaces,
};
