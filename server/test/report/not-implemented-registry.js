// Single source of truth for every spec test case this suite could not
// honestly test against the real implementation, with the exact
// architectural reason. report/generate-report.js reads this directly so
// the final report can never silently drift from what's declared here.
//
// Each entry: { id, part, reason }

module.exports = [
  // Part 3 / Part 22 — multi-creator isolation via the live API
  {
    id: "TC-012",
    part: "Part 3: Creator",
    reason:
      "getOrCreateCreator() (server.js:36) runs SELECT * FROM creators LIMIT 1 with no way to address a specific " +
      "creator via any API request. Multi-creator API-level isolation cannot be exercised. DB-layer substitute in " +
      "unit/creator-scoping.test.js proves the underlying WHERE creator_id = ? filtering is real and correct.",
  },
  { id: "TC-013", part: "Part 3: Creator", reason: "Same as TC-012 — no API mechanism to act as a second creator." },
  { id: "TC-014", part: "Part 3: Creator", reason: "Same as TC-012 — no API mechanism to act as a second creator." },
  { id: "TC-154", part: "Part 22: Multi-Creator Isolation", reason: "Same as TC-012 — single-workspace architecture, deliberate MVP scope (README/PRD: 'Multi-tenant SaaS remains out of scope')." },
  { id: "TC-155", part: "Part 22: Multi-Creator Isolation", reason: "Same as TC-012." },
  { id: "TC-156", part: "Part 22: Multi-Creator Isolation", reason: "Same as TC-012." },
  { id: "TC-157", part: "Part 22: Multi-Creator Isolation", reason: "Same as TC-012." },
  { id: "TC-158", part: "Part 22: Multi-Creator Isolation", reason: "Same as TC-012." },
  { id: "TC-159", part: "Part 22: Multi-Creator Isolation", reason: "Same as TC-012 — DB-layer substitute provided in unit/creator-scoping.test.js." },

  // Part 4 — file upload
  {
    id: "TC-016",
    part: "Part 4: Source Content Ingestion",
    reason: "No file-upload route exists anywhere in server.js (confirmed: no multer dependency, no upload middleware). Only raw_text (pasted string) is accepted.",
  },
  { id: "TC-017", part: "Part 4: Source Content Ingestion", reason: "Same as TC-016 — no image upload route exists." },

  // Part 5 — YouTube ingestion, entirely absent
  { id: "TC-025", part: "Part 5: YouTube/Transcript Ingestion", reason: "No YouTube URL ingestion or transcript-extraction code path exists anywhere in the codebase (confirmed by source grep)." },
  { id: "TC-026", part: "Part 5: YouTube/Transcript Ingestion", reason: "Same as TC-025." },
  { id: "TC-027", part: "Part 5: YouTube/Transcript Ingestion", reason: "Same as TC-025." },
  { id: "TC-028", part: "Part 5: YouTube/Transcript Ingestion", reason: "Same as TC-025." },
  { id: "TC-029", part: "Part 5: YouTube/Transcript Ingestion", reason: "Same as TC-025." },
  { id: "TC-030", part: "Part 5: YouTube/Transcript Ingestion", reason: "Same as TC-025." },

  // Part 11 — literal 4-state campaign machine
  {
    id: "TC-087",
    part: "Part 11: Multimodal Campaign",
    reason:
      "campaigns.status only ever takes the real values 'open'/'complete' in the live SQLite-backed implementation. " +
      "The PENDING->GENERATING->READY->APPROVED per-campaign state machine described in the spec exists only in the " +
      "undeployed CampaignManager.sol contract and in README architecture diagrams. Adapted and tested as the real " +
      "open->complete transition in unit/campaign-lifecycle.test.js and api/campaigns.test.js instead.",
  },

  // Part 23-24 — provider-specific real failure injection gaps
  {
    id: "TC-162",
    part: "Part 23: Error Handling",
    reason:
      "image.js's Pollinations.ai BASE_URL is a hardcoded string constant, not read from an environment variable " +
      "(unlike Minds' MINDS_API_BASE). Real connection-failure injection would require modifying production code, " +
      "which is out of scope. mocked/image-provider-failure.test.js is the honest, clearly-labeled substitute.",
  },
  { id: "TC-163", part: "Part 23: Error Handling", reason: "Same as TC-162 — Pollinations timeout injection has the same hardcoded-endpoint limitation." },
  {
    id: "TC-164",
    part: "Part 23: Error Handling",
    reason:
      "voice.js's Edge TTS connection target is internal to the msedge-tts npm library with no exposed configuration " +
      "point. Real failure injection would require modifying production code. mocked/voice-provider-failure.test.js " +
      "is the honest, clearly-labeled substitute.",
  },
  { id: "TC-165", part: "Part 23: Error Handling", reason: "Same as TC-164 — Edge TTS timeout injection has the same no-configurable-endpoint limitation." },

  // Part 30 — security, upload-dependent case
  {
    id: "TC-193",
    part: "Part 30: Security",
    reason: "No upload route exists (see TC-016/017), so 'uploaded files accessing arbitrary server filesystem paths' has no code path to attack. path-traversal.test.js instead tests the real analogous surface: the /media static route and DB-parameterized :id params.",
  },

  // Part 31 — media corruption/missing-file edge cases not independently reachable
  {
    id: "TC-031-media-corrupted",
    part: "Part 31: Media Tests",
    reason:
      "'Corrupted file' and 'inaccessible file' cases for images/audio are not independently producible without either " +
      "modifying production code (to inject a corrupt write) or relying on OS-level file permission manipulation that " +
      "is not portable across this suite's Windows/Linux CI targets. The real, reachable media-serving behavior " +
      "(valid file, missing id, 404) is covered in api/images.test.js and api/voice.test.js.",
  },

  // Part 5's document upload variant referenced implicitly in Part 4 TC-020
  {
    id: "TC-020-file-type",
    part: "Part 4: Source Content Ingestion",
    reason: "The spec's TC-020 as literally worded ('unsupported file type') presumes an upload mechanism that doesn't exist (see TC-016/017). api/content.test.js instead tests the real analogous case: a request with no raw_text field at all.",
  },
];
