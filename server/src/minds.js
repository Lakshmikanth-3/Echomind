const API_BASE = process.env.MINDS_API_BASE || "https://api.build.hellominds.ai";
const API_KEY = process.env.MINDS_BUILDER_API_KEY;
const MIND_ID = process.env.MINDS_MIND_ID;

if (!API_KEY || !MIND_ID) {
  throw new Error("MINDS_BUILDER_API_KEY and MINDS_MIND_ID must be set in .env");
}

async function mindsFetch(pathname, options = {}) {
  const res = await fetch(`${API_BASE}${pathname}`, {
    ...options,
    headers: {
      "X-Api-Key": API_KEY,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Minds API ${options.method || "GET"} ${pathname} -> ${res.status}: ${body}`);
  }
  return res.json();
}

async function ensureConversation(alias) {
  try {
    return await mindsFetch(`/v1/messaging/conversations/${alias}`);
  } catch (err) {
    if (!String(err.message).includes("404")) throw err;
  }
  return mindsFetch("/v1/messaging/conversation", {
    method: "POST",
    body: JSON.stringify({ alias, mindId: MIND_ID }),
  });
}

async function getHistory(alias, limit = 50) {
  return mindsFetch(`/v1/messaging/histories/${alias}?limit=${limit}`);
}

async function sendMessage(alias, messageText) {
  return mindsFetch("/v1/messaging/message", {
    method: "POST",
    body: JSON.stringify({ alias, messageText }),
  });
}

// Tracks reply messageIds already handed back to a caller, per conversation
// alias. Without this, a fast-returning call (e.g. the next format in a
// generation loop) can match an older reply that a previous call already
// consumed, since that reply is still recent enough to fall inside the
// timestamp window - silently pairing the wrong reply with the wrong prompt.
const consumedReplyIds = new Map();

/**
 * Sends a message and polls conversation history until the Mind replies.
 * Necessary because the Messaging API is async: send returns immediately,
 * the reply arrives as a new history row moments later.
 */
async function askMind(alias, messageText, { timeoutMs = 90000, pollMs = 2000 } = {}) {
  await ensureConversation(alias);
  const sentAt = Date.now();
  const sentResult = await sendMessage(alias, messageText);
  const sentMessageId = sentResult?.messageId || null;
  const consumed = consumedReplyIds.get(alias) || new Set();
  consumedReplyIds.set(alias, consumed);

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, pollMs));
    const history = await getHistory(alias, 20);
    // History order is not guaranteed; always resolve the reply by timestamp,
    // not array position or "latest id at send time" (which can match a stale
    // older reply once ordering assumptions are wrong).
    const candidates = history
      .filter(
        (m) =>
          m.senderType === 0 &&
          m.messageText &&
          m.messageId !== sentMessageId &&
          !consumed.has(m.messageId) &&
          Date.parse(m.createdAt) >= sentAt - 3000
      )
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    if (candidates.length) {
      consumed.add(candidates[0].messageId);
      return stripHtml(candidates[0].messageText);
    }
  }
  throw new Error("Timed out waiting for Mind reply");
}

function stripHtml(text) {
  return text.replace(/<[^>]+>/g, "").trim();
}

module.exports = { askMind, ensureConversation, getHistory, sendMessage, MIND_ID };
