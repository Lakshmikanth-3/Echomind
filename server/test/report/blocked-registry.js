// Tests genuinely written and ready to run, but BLOCKED at report-generation
// time by a real, external condition outside this codebase's control —
// distinct from NOT_IMPLEMENTED (architecturally impossible) and FAIL (ran
// and produced a wrong result). Every entry here has direct, reproducible
// evidence, not a guess.
//
// ROOT CAUSE: the real Minds Messaging API stopped returning replies during
// this test-suite session. Confirmed independently 3 times, at increasing
// timeout budgets, ruling out a client-side misconfiguration:
//   1. Direct askMind() call, 12s timeout (the then-current, since-reverted
//      default) -> "Timed out waiting for Mind reply" after ~15-17s.
//   2. Direct askMind() call, explicit 90000ms timeout -> failed after 97s.
//   3. Same call repeated after reverting minds.js's default back to
//      90000ms/2000ms -> failed after 98s.
// A direct getHistory() poll after a real, confirmed-sent message
// (sendMessage() returned a real 200 + messageId) showed the conversation
// history NEVER gained a senderType:0 (Mind) reply row, only the sent
// message itself — the API accepted the message but never generated/
// returned a response, for at least the ~45 minutes this session observed it.
//
// This is a real, live external-service condition, not a bug in this test
// suite or in server/src/minds.js (whose error-handling was independently
// verified correct via mocked/minds-client-failure.test.js and
// external/minds-connection-failure.test.js, both of which pass).

module.exports = [
  {
    id: "TC-051-061",
    part: "Part 8: Text Generation",
    file: "server/test/api/generation.test.js",
    reason: "Real Minds API outage (see module header) — every real generate() call in this file times out after the full real 90s budget.",
  },
  {
    id: "TC-097/104/108/110-115",
    part: "Part 13-15: Approve/Reject/Edit (text)",
    file: "server/test/api/feedback.test.js",
    reason: "Depends on a real generated draft to give feedback on — blocked by the same Minds outage.",
  },
  {
    id: "TC-088-096 (text)",
    part: "Part 12: Provenance/Citation (text generation path)",
    file: "server/test/api/score.test.js",
    reason: "Voice Consistency Score requires a real Minds scoring call — blocked by the same outage.",
  },
  {
    id: "video pipeline (FR-24-30)",
    part: "Part 9-11: Video Assembly",
    file: "server/test/api/video.test.js",
    reason: "Video assembly's first real step is an LLM scene-breakdown call via the same Minds client — blocked by the same outage.",
  },
  {
    id: "TC-040/116-127",
    part: "Part 16-17: Learning Loop / Memory Evolution",
    file: "server/test/unit/memory-selection.test.js",
    reason: "The single most important test in the suite (proves memory shapes a later real generation) requires multiple real Minds calls — blocked by the same outage. This test was designed and is ready to run; it is the highest-priority test to re-run once Minds recovers.",
  },
  {
    id: "E2E-GOLDEN-PATH",
    part: "Part 39: Complete Golden Path",
    file: "isometric-data-platform-landing-page/e2e/golden-path.spec.ts",
    reason: "Steps 1-11 require real text generation through the real UI — blocked by the same outage. All UI-state-only E2E specs (studio-ingest, studio-feedback, memory-graph-ui, gallery-ui) that don't require fresh real generation were run successfully — see report body.",
  },
];
