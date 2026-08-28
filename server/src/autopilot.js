// Autonomous follow-up: periodically scans open campaigns for outstanding
// formats and generates them on its own, without a human clicking anything.
// Throttled per-campaign via last_touched_at so it doesn't hammer the same
// campaign every tick. Calls the real /generate route over HTTP (same code
// path a manual click uses) rather than duplicating its logic.
const stats = { runs: 0, lastRunAt: null, lastResults: [] };

function startAutopilot(db, { intervalMs = 90000, port = process.env.PORT || 3000 } = {}) {
  async function tick() {
    stats.runs += 1;
    stats.lastRunAt = new Date().toISOString();
    const results = [];
    try {
      const open = db.prepare("SELECT * FROM campaigns WHERE status = 'open'").all();
      for (const campaign of open) {
        const planned = JSON.parse(campaign.planned_formats);
        const completed = JSON.parse(campaign.completed_formats);
        const outstanding = planned.filter((f) => !completed.includes(f));
        if (!outstanding.length) continue;

        const lastTouchedMs = new Date(campaign.last_touched_at).getTime();
        if (Date.now() - lastTouchedMs < intervalMs) continue; // throttle

        const format = outstanding[0];
        try {
          const res = await fetch(`http://127.0.0.1:${port}/api/content/${campaign.content_item_id}/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ formats: [format], allowLocalFallback: true }),
          });
          const body = await res.json();
          const draft = body.drafts && body.drafts[0];
          results.push({ campaignId: campaign.id, format, ok: !draft?.error, error: draft?.error || null });
          console.log(`[autopilot] auto-generated "${format}" for campaign ${campaign.id} ok=${!draft?.error}`);
        } catch (err) {
          results.push({ campaignId: campaign.id, format, ok: false, error: err.message });
          console.error(`[autopilot] failed on campaign ${campaign.id}:`, err.message);
        }
      }
    } catch (err) {
      console.error("[autopilot] tick failed:", err.message);
    }
    stats.lastResults = results;
  }

  setTimeout(tick, 5000); // let the server finish booting first
  setInterval(tick, intervalMs);
  console.log(`[autopilot] started — checking open campaigns every ${intervalMs / 1000}s`);
}

function getAutopilotStatus() {
  return stats;
}

module.exports = { startAutopilot, getAutopilotStatus };
