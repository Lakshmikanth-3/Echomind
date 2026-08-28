const path = require("path");
const Database = require("better-sqlite3");

const dbPath = process.env.ECHOMIND_DB_PATH || path.join(__dirname, "..", "echomind.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS creators (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  platforms TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS content_items (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL,
  raw_text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (creator_id) REFERENCES creators(id)
);

CREATE TABLE IF NOT EXISTS memory_entries (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  category TEXT NOT NULL,
  format TEXT,
  content TEXT NOT NULL,
  source_draft_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (creator_id) REFERENCES creators(id)
);

CREATE TABLE IF NOT EXISTS drafts (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL,
  format TEXT NOT NULL,
  text TEXT NOT NULL,
  memory_version INTEGER NOT NULL,
  memory_citations TEXT NOT NULL DEFAULT '[]',
  confidence_flag INTEGER NOT NULL DEFAULT 0,
  confidence_reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  feedback_note TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (content_item_id) REFERENCES content_items(id)
);

CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL,
  planned_formats TEXT NOT NULL DEFAULT '[]',
  completed_formats TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'open',
  last_touched_at TEXT NOT NULL,
  FOREIGN KEY (content_item_id) REFERENCES content_items(id)
);

CREATE TABLE IF NOT EXISTS image_assets (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  prompt TEXT NOT NULL,
  aspect_ratio TEXT NOT NULL,
  provider TEXT NOT NULL,
  image_url TEXT NOT NULL,
  cost_usd REAL,
  memory_citations TEXT NOT NULL DEFAULT '[]',
  confidence_flag INTEGER NOT NULL DEFAULT 0,
  confidence_reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  feedback_note TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (content_item_id) REFERENCES content_items(id)
);

CREATE TABLE IF NOT EXISTS audio_assets (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL,
  draft_id TEXT,
  source_text TEXT NOT NULL,
  voice_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  audio_url TEXT NOT NULL,
  duration_ms INTEGER,
  memory_citations TEXT NOT NULL DEFAULT '[]',
  confidence_flag INTEGER NOT NULL DEFAULT 0,
  confidence_reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  feedback_note TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (content_item_id) REFERENCES content_items(id)
);

CREATE TABLE IF NOT EXISTS video_projects (
  id TEXT PRIMARY KEY,
  content_item_id TEXT NOT NULL,
  draft_id TEXT,
  script TEXT NOT NULL,
  scenes TEXT NOT NULL DEFAULT '[]',
  duration_ms INTEGER,
  video_url TEXT,
  memory_citations TEXT NOT NULL DEFAULT '[]',
  confidence_flag INTEGER NOT NULL DEFAULT 0,
  confidence_reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  feedback_note TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (content_item_id) REFERENCES content_items(id)
);
`);

// Migration: memory_entries predates the multimodal (visual/video/voice) memory
// domains. Without a modality marker, a visual preference like "clean
// backgrounds" would be indistinguishable from a text tone preference and
// would leak into text-generation prompts. Backfill existing rows as 'text'
// since that's the only modality that existed before this column.
const memoryEntryColumns = db.prepare("PRAGMA table_info(memory_entries)").all().map((c) => c.name);
if (!memoryEntryColumns.includes("modality")) {
  db.exec("ALTER TABLE memory_entries ADD COLUMN modality TEXT NOT NULL DEFAULT 'text'");
}

// Migration: distinguishes real provider-generated assets from the explicit,
// opt-in local-fallback path (used when a live external AI provider is
// unreachable) so the two are never confused when inspecting records.
for (const table of ["drafts", "image_assets", "audio_assets", "video_projects"]) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes("source")) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN source TEXT NOT NULL DEFAULT 'live'`);
  }
}

module.exports = db;
