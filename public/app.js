const state = { selectedContentId: null, network: null };

const $ = (sel) => document.querySelector(sel);

async function api(path, options) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `request failed: ${res.status}`);
  return body;
}

function fmtLabel(f) {
  return { x_thread: "X thread", instagram: "Instagram", linkedin: "LinkedIn", shorts_script: "Shorts script" }[f] || f;
}

// ---------- Creator ----------

async function loadCreator() {
  const creator = await api("/api/creator");
  $("#creatorName").textContent = creator.name;
  return creator;
}

$("#editCreatorBtn").addEventListener("click", async () => {
  const name = prompt("Creator name (real):");
  if (!name) return;
  await api("/api/creator", { method: "PUT", body: JSON.stringify({ name }) });
  loadCreator();
});

// ---------- Nudge banner (autonomous follow-up, login-triggered) ----------

function fmtHoursOpen(hours) {
  if (hours < 1) return "less than an hour";
  if (hours < 48) return `${Math.round(hours)} hour${Math.round(hours) === 1 ? "" : "s"}`;
  return `${Math.round(hours / 24)} day${Math.round(hours / 24) === 1 ? "" : "s"}`;
}

async function loadNudges() {
  const open = await api("/api/campaigns/open");
  const banner = $("#nudgeBanner");
  if (!open.length) {
    banner.classList.add("hidden");
    return;
  }
  const total = open.reduce((sum, c) => sum + c.outstanding_formats.length, 0);
  const staleCount = open.filter((c) => c.stale).length;
  const headline = staleCount
    ? `<strong>${staleCount}</strong> campaign${staleCount === 1 ? " has" : "s have"} been waiting for review for over 4 hours. `
    : `You have <strong>${total}</strong> unreviewed draft${total === 1 ? "" : "s"} across ${open.length} open campaign${open.length === 1 ? "" : "s"}. `;
  banner.innerHTML = headline +
    open.map((c) => {
      const waited = c.stale ? ` — waiting ${fmtHoursOpen(c.hours_open)}` : "";
      return `<a href="#" data-id="${c.content_item_id}" class="resume-link">Resume: "${escapeHtml(c.content_preview)}…" (${c.outstanding_formats.map(fmtLabel).join(", ")}${waited})</a>`;
    }).join(" · ");
  banner.classList.remove("hidden");
  banner.querySelectorAll(".resume-link").forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      selectContent(a.dataset.id);
    })
  );
}

// ---------- Content ingestion ----------

$("#ingestBtn").addEventListener("click", async () => {
  const rawText = $("#rawText").value.trim();
  if (!rawText) return alert("Paste some real source content first.");
  const formats = [...document.querySelectorAll(".formats input:checked")].map((i) => i.value);
  if (!formats.length) return alert("Pick at least one format.");

  const btn = $("#ingestBtn");
  btn.disabled = true;
  const statusLine = $("#ingestStatus");
  statusLine.textContent = "Ingesting content...";

  try {
    const { content_item } = await api("/api/content", { method: "POST", body: JSON.stringify({ raw_text: rawText, formats }) });
    $("#rawText").value = "";
    await loadContentList();
    selectContent(content_item.id);
    statusLine.textContent = `Generating ${formats.length} draft(s) via EchoMind — this can take up to a minute per format...`;
    const { drafts } = await api(`/api/content/${content_item.id}/generate`, { method: "POST", body: JSON.stringify({ formats }) });
    const failed = drafts.filter((d) => d.error);
    statusLine.textContent = failed.length
      ? `Generated ${drafts.length - failed.length}/${drafts.length}. Errors: ${failed.map((f) => f.error).join("; ")}`
      : `Generated ${drafts.length} draft(s).`;
    renderDrafts(state.selectedContentId);
    loadMemoryGraph();
    loadNudges();
  } catch (err) {
    statusLine.textContent = `Error: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
});

async function loadContentList() {
  const items = await api("/api/content");
  const list = $("#contentList");
  if (!items.length) {
    list.innerHTML = `<div class="empty-state">No content ingested yet.</div>`;
    return;
  }
  list.innerHTML = items
    .map(
      (item) => `<div class="content-item ${item.id === state.selectedContentId ? "active" : ""}" data-id="${item.id}">
        <div>${new Date(item.created_at).toLocaleString()}</div>
        <div class="preview">${escapeHtml(item.raw_text.slice(0, 90))}…</div>
      </div>`
    )
    .join("");
  list.querySelectorAll(".content-item").forEach((el) =>
    el.addEventListener("click", () => selectContent(el.dataset.id))
  );
}

function selectContent(id) {
  state.selectedContentId = id;
  document.querySelectorAll(".content-item").forEach((el) => el.classList.toggle("active", el.dataset.id === id));
  $("#generateImagesBtn").disabled = false;
  $("#generateVoiceBtn").disabled = false;
  renderDrafts(id);
  renderImages(id);
  renderVoice(id);
}

// ---------- Drafts ----------

async function renderDrafts(contentId) {
  if (!contentId) return;
  const drafts = await api(`/api/content/${contentId}/drafts`);
  const container = $("#draftsList");
  if (!drafts.length) {
    container.innerHTML = `<div class="empty-state">No drafts yet for this content item.</div>`;
    return;
  }
  container.innerHTML = drafts.map((d) => draftCardHtml(d)).join("");

  drafts.forEach((d) => {
    const card = container.querySelector(`[data-draft-id="${d.id}"]`);
    card.querySelector(".approve-btn")?.addEventListener("click", () => sendFeedback(d.id, "approved"));
    card.querySelector(".reject-btn")?.addEventListener("click", () => {
      const note = card.querySelector(".note-input").value.trim();
      sendFeedback(d.id, "rejected", note);
    });
    card.querySelector(".edit-btn")?.addEventListener("click", () => {
      const note = card.querySelector(".note-input").value.trim();
      if (!note) return alert("Add a note describing the edit (e.g. 'too formal').");
      sendFeedback(d.id, "edited", note);
    });
    card.querySelector(".score-btn")?.addEventListener("click", () => checkScore(d));
    card.querySelector(".diff-btn")?.addEventListener("click", () => toggleDiff(d));
  });
}

function draftCardHtml(d) {
  const citationsHtml = d.memory_citations.length
    ? `<div class="citations"><strong>Memory used to generate this draft:</strong>${d.memory_citations
        .map((c) => `<div class="cite-item"><span class="cat">${c.category.replace(/_/g, " ")}:</span> ${escapeHtml(c.content.slice(0, 90))}</div>`)
        .join("")}</div>`
    : `<div class="citations"><em>No prior memory existed yet — this is a first draft.</em></div>`;

  const confidenceHtml = d.confidence_flag
    ? `<div class="confidence-flag">⚠ ${escapeHtml(d.confidence_reason)}</div>`
    : "";

  return `<div class="draft-card" data-draft-id="${d.id}">
    <div class="draft-head">
      <span class="format-badge">${fmtLabel(d.format)}</span>
      <span class="status-badge ${d.status}">${d.status}</span>
    </div>
    <div class="draft-text">${escapeHtml(d.text)}</div>
    ${confidenceHtml}
    ${citationsHtml}
    <input class="note-input" placeholder="Optional note (e.g. 'too formal', 'great hook')" />
    <div class="draft-actions">
      <button class="secondary approve-btn">Approve</button>
      <button class="secondary reject-btn">Reject</button>
      <button class="secondary edit-btn">Edit-with-note</button>
      <button class="secondary score-btn">Check voice consistency score</button>
      <button class="secondary diff-btn">View session diff</button>
    </div>
    <div class="score-line" data-score></div>
    <div class="diff-block hidden" data-diff></div>
  </div>`;
}

async function sendFeedback(draftId, status, note) {
  await api(`/api/drafts/${draftId}/feedback`, { method: "POST", body: JSON.stringify({ status, note }) });
  renderDrafts(state.selectedContentId);
  loadMemoryGraph();
  loadNudges();
}

async function checkScore(draft) {
  const card = document.querySelector(`[data-draft-id="${draft.id}"] [data-score]`);
  card.textContent = "Scoring against approved voice examples...";
  try {
    const { score, basis, reason } = await api(`/api/content/${draft.content_item_id}/score?format=${draft.format}`);
    card.textContent = score === null
      ? `Voice Consistency Score: not enough data yet (${reason || "no approved examples"})`
      : `Voice Consistency Score: ${score}/100 (based on ${basis} approved example${basis === 1 ? "" : "s"})`;
  } catch (err) {
    card.textContent = `Error: ${err.message}`;
  }
}

async function toggleDiff(draft) {
  const block = document.querySelector(`[data-draft-id="${draft.id}"] [data-diff]`);
  if (!block.classList.contains("hidden")) {
    block.classList.add("hidden");
    return;
  }
  block.textContent = "Loading session history...";
  block.classList.remove("hidden");
  const versions = await api(`/api/content/${draft.content_item_id}/diff?format=${draft.format}`);
  if (versions.length < 2) {
    block.innerHTML = `<div class="empty-state">Only one session exists for this format so far — generate another draft later to compare.</div>`;
    return;
  }
  const first = versions[0];
  const last = versions[versions.length - 1];
  block.innerHTML = `<div class="diff-pair">
    <div class="col-diff"><h4>Session 1 — ${new Date(first.created_at).toLocaleString()}</h4>${escapeHtml(first.text)}</div>
    <div class="col-diff"><h4>Session ${versions.length} — ${new Date(last.created_at).toLocaleString()}</h4>${escapeHtml(last.text)}</div>
  </div>`;
}

// ---------- Images ----------

$("#generateImagesBtn").addEventListener("click", async () => {
  const contentId = state.selectedContentId;
  if (!contentId) return;
  const platforms = [...document.querySelectorAll("#imagePlatforms input:checked")].map((i) => i.value);
  if (!platforms.length) return alert("Pick at least one platform.");

  const btn = $("#generateImagesBtn");
  btn.disabled = true;
  const statusLine = $("#imagesStatus");
  statusLine.textContent = `Generating ${platforms.length} image(s) — this calls a real image generation API...`;

  try {
    const { images } = await api(`/api/content/${contentId}/images`, { method: "POST", body: JSON.stringify({ platforms }) });
    const failed = images.filter((i) => i.error);
    statusLine.textContent = failed.length
      ? `Generated ${images.length - failed.length}/${images.length}. Errors: ${failed.map((f) => f.error).join("; ")}`
      : `Generated ${images.length} image(s).`;
    renderImages(contentId);
    loadMemoryGraph();
  } catch (err) {
    statusLine.textContent = `Error: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
});

async function renderImages(contentId) {
  if (!contentId) return;
  const images = await api(`/api/content/${contentId}/images`);
  const container = $("#imagesGrid");
  if (!images.length) {
    container.innerHTML = `<div class="empty-state">No images yet for this content item.</div>`;
    return;
  }
  container.innerHTML = images.map((img) => imageCardHtml(img)).join("");
  images.forEach((img) => {
    const card = container.querySelector(`[data-image-id="${img.id}"]`);
    card.querySelector(".approve-btn")?.addEventListener("click", () => sendAssetFeedback("images", img.id, "approved", null, () => renderImages(contentId)));
    card.querySelector(".reject-btn")?.addEventListener("click", () => {
      const note = card.querySelector(".note-input").value.trim();
      sendAssetFeedback("images", img.id, "rejected", note, () => renderImages(contentId));
    });
    card.querySelector(".edit-btn")?.addEventListener("click", () => {
      const note = card.querySelector(".note-input").value.trim();
      if (!note) return alert("Add a note describing the edit (e.g. 'too busy, use flat colors').");
      sendAssetFeedback("images", img.id, "edited", note, () => renderImages(contentId));
    });
  });
}

function imageCardHtml(img) {
  if (img.error) return `<div class="asset-card"><em>Failed: ${escapeHtml(img.error)}</em></div>`;
  const citationsHtml = img.memory_citations.length
    ? `<div class="citations"><strong>Memory used to generate this image:</strong>${img.memory_citations
        .map((c) => `<div class="cite-item"><span class="cat">${c.category.replace(/_/g, " ")}:</span> ${escapeHtml(c.content.slice(0, 90))}</div>`)
        .join("")}</div>`
    : `<div class="citations"><em>No prior visual memory existed yet — this is a first draft.</em></div>`;
  const confidenceHtml = img.confidence_flag ? `<div class="confidence-flag">⚠ ${escapeHtml(img.confidence_reason)}</div>` : "";

  return `<div class="asset-card" data-image-id="${img.id}">
    <div class="asset-head">
      <span class="format-badge">${fmtLabel(img.platform)}</span>
      <span class="status-badge ${img.status}">${img.status}</span>
    </div>
    <div class="asset-meta">${img.aspect_ratio} · ${escapeHtml(img.provider)} · $${(img.cost_usd || 0).toFixed(3)}</div>
    <img src="${img.image_url}" alt="${escapeHtml(img.platform)} generated image" />
    ${confidenceHtml}
    ${citationsHtml}
    <input class="note-input" placeholder="Optional note (e.g. 'too busy', 'love this style')" />
    <div class="draft-actions">
      <button class="secondary approve-btn">Approve</button>
      <button class="secondary reject-btn">Reject</button>
      <button class="secondary edit-btn">Edit-with-note</button>
    </div>
  </div>`;
}

// ---------- Voice ----------

$("#generateVoiceBtn").addEventListener("click", async () => {
  const contentId = state.selectedContentId;
  if (!contentId) return;
  const btn = $("#generateVoiceBtn");
  btn.disabled = true;
  const statusLine = $("#voiceStatus");
  statusLine.textContent = "Generating voiceover — this calls a real text-to-speech API...";

  try {
    await api(`/api/content/${contentId}/voice`, { method: "POST", body: JSON.stringify({}) });
    statusLine.textContent = "Voiceover generated.";
    renderVoice(contentId);
    loadMemoryGraph();
  } catch (err) {
    statusLine.textContent = `Error: ${err.message}`;
  } finally {
    btn.disabled = false;
  }
});

async function renderVoice(contentId) {
  if (!contentId) return;
  const audio = await api(`/api/content/${contentId}/voice`);
  const container = $("#voiceList");
  if (!audio.length) {
    container.innerHTML = `<div class="empty-state">No voiceovers yet for this content item.</div>`;
    return;
  }
  container.innerHTML = audio.map((a) => audioCardHtml(a)).join("");
  audio.forEach((a) => {
    const card = container.querySelector(`[data-audio-id="${a.id}"]`);
    card.querySelector(".approve-btn")?.addEventListener("click", () => sendAssetFeedback("voice", a.id, "approved", null, () => renderVoice(contentId)));
    card.querySelector(".reject-btn")?.addEventListener("click", () => {
      const note = card.querySelector(".note-input").value.trim();
      sendAssetFeedback("voice", a.id, "rejected", note, () => renderVoice(contentId));
    });
    card.querySelector(".edit-btn")?.addEventListener("click", () => {
      const note = card.querySelector(".note-input").value.trim();
      if (!note) return alert("Add a note describing the edit (e.g. 'speak slower').");
      sendAssetFeedback("voice", a.id, "edited", note, () => renderVoice(contentId));
    });
  });
}

function audioCardHtml(a) {
  const citationsHtml = a.memory_citations.length
    ? `<div class="citations"><strong>Memory used to generate this voiceover:</strong>${a.memory_citations
        .map((c) => `<div class="cite-item"><span class="cat">${c.category.replace(/_/g, " ")}:</span> ${escapeHtml(c.content.slice(0, 90))}</div>`)
        .join("")}</div>`
    : `<div class="citations"><em>No prior voice memory existed yet — this is a first draft.</em></div>`;
  const confidenceHtml = a.confidence_flag ? `<div class="confidence-flag">⚠ ${escapeHtml(a.confidence_reason)}</div>` : "";

  return `<div class="asset-card" data-audio-id="${a.id}">
    <div class="asset-head">
      <span class="format-badge">voiceover</span>
      <span class="status-badge ${a.status}">${a.status}</span>
    </div>
    <div class="asset-meta">voice: ${escapeHtml(a.voice_id)} · ${escapeHtml(a.provider)} · ~${Math.round((a.duration_ms || 0) / 1000)}s (estimated)</div>
    <audio controls src="${a.audio_url}"></audio>
    ${confidenceHtml}
    ${citationsHtml}
    <input class="note-input" placeholder="Optional note (e.g. 'speak slower', 'great pacing')" />
    <div class="draft-actions">
      <button class="secondary approve-btn">Approve</button>
      <button class="secondary reject-btn">Reject</button>
      <button class="secondary edit-btn">Edit-with-note</button>
    </div>
  </div>`;
}

// ---------- Shared feedback helper (images/voice) ----------

async function sendAssetFeedback(kind, id, status, note, onDone) {
  await api(`/api/${kind}/${id}/feedback`, { method: "POST", body: JSON.stringify({ status, note }) });
  onDone();
  loadMemoryGraph();
  loadNudges();
}

// ---------- Memory graph ----------

async function loadMemoryGraph() {
  const { nodes, edges } = await api("/api/memory-graph");
  const el = $("#memoryGraph");
  if (!nodes.length) {
    el.innerHTML = `<div class="empty-state">No memory yet. Approve or reject a draft to start building the voice memory graph.</div>`;
    return;
  }
  el.innerHTML = "";

  const colors = {
    tone: "#6c8cff",
    banned_phrase: "#e8543d",
    preferred_structure: "#e8a33d",
    approved_example: "#3ecf8e",
    rejected_example: "#e8543d",
    draft: "#9aa0ac",
  };

  const visNodes = nodes.map((n) => ({
    id: n.id,
    label: n.type === "draft" ? `📝 ${n.label}` : n.label,
    shape: n.type === "draft" ? "box" : "dot",
    color: colors[n.category] || "#6c8cff",
    font: { color: "#e8e9ec", size: 11 },
  }));
  const visEdges = edges.map((e) => ({ from: e.from, to: e.to, color: { color: "#2a2e38" } }));

  state.network = new vis.Network(
    el,
    { nodes: new vis.DataSet(visNodes), edges: new vis.DataSet(visEdges) },
    {
      physics: { stabilization: true, barnesHut: { gravitationalConstant: -4000 } },
      interaction: { hover: true },
    }
  );
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---------- Init ----------

(async function init() {
  await loadCreator();
  await loadContentList();
  await loadNudges();
  await loadMemoryGraph();
})();
