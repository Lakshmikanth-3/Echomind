// Canned raw_text bodies for content-ingestion tests. Real, deterministic,
// no randomness, so assertions about generated content referencing the
// source topic are meaningful and repeatable.
const SHORT_TRANSCRIPT =
  "Artificial intelligence is changing software development. AI coding assistants can help developers write code, understand errors, generate tests, and explore unfamiliar codebases. However, developers still need to review generated code carefully.";

const NEURAL_NETWORK_TRANSCRIPT = "How neural networks recognize handwritten digits.";

const AI_AGENTS_TRANSCRIPT = "How AI Agents Work: autonomous systems that plan, act, and learn from feedback loops.";

const UNICODE_TRANSCRIPT = "AI 正在改变软件开发。 émojis and accénts test unicode handling — 🤖✨.";

// express.json({ limit: "2mb" }) in server.js:13 — one character over that
// boundary should trigger Express's real payload-too-large rejection.
function oversizedContent(overBytes = 1024) {
  const targetBytes = 2 * 1024 * 1024 + overBytes;
  return "A".repeat(targetBytes);
}

const EMPTY_CONTENT = "";
const WHITESPACE_ONLY_CONTENT = "   \n\t  ";

module.exports = {
  SHORT_TRANSCRIPT,
  NEURAL_NETWORK_TRANSCRIPT,
  AI_AGENTS_TRANSCRIPT,
  UNICODE_TRANSCRIPT,
  oversizedContent,
  EMPTY_CONTENT,
  WHITESPACE_ONLY_CONTENT,
};
