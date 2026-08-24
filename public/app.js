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

async function loadNudges() {
  const open = await api("/api/campaigns/open");
  const banner = $("#nudgeBanner");
  if (!open.length) {
    banner.classList.add("hidden");
    return;
  }
  const total = open.reduce((sum, c) => sum + c.outstanding_formats.length, 0);
  banner.innerHTML = `You have <strong>${total}</strong> unreviewed draft${total === 1 ? "" : "s"} across ${open.length} open campaign${open.length === 1 ? "" : "s"}. ` +
    open.map((c) => `<a href="#" data-id="${c.content_item_id}" class="resume-link">Resume: "${escapeHtml(c.content_preview)}…" (${c.outstanding_formats.map(fmtLabel).join(", ")})</a>`).join(" · ");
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
  renderDrafts(id);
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
