// Typed client for the real EchoMind Express API (server/src/server.js).
// Every function here corresponds 1:1 to a real, working endpoint — no mocks.

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3000";

export type FormatValue = "x_thread" | "instagram" | "linkedin" | "shorts_script";
export type FeedbackStatus = "approved" | "rejected" | "edited";

export interface Creator {
  id: string;
  name: string;
  platforms: string[];
  created_at: string;
}

export interface ContentItem {
  id: string;
  creator_id: string;
  raw_text: string;
  created_at: string;
}

export interface Campaign {
  id: string;
  content_item_id: string;
  planned_formats: string[];
  completed_formats: string[];
  status: string;
  last_touched_at: string;
}

export interface MemoryCitation {
  id: string;
  category: string;
  content: string;
}

export interface Draft {
  id: string;
  content_item_id: string;
  format: FormatValue;
  text: string;
  memory_citations: MemoryCitation[];
  confidence_flag: boolean;
  confidence_reason: string | null;
  status: string;
  feedback_note: string | null;
  created_at: string;
  source?: "live" | "local_fallback";
  error?: string;
}

export interface ImageAsset {
  id: string;
  content_item_id: string;
  platform: FormatValue;
  prompt: string;
  aspect_ratio: string;
  provider: string;
  image_url: string;
  cost_usd: number;
  memory_citations: MemoryCitation[];
  confidence_flag: boolean;
  confidence_reason: string | null;
  status: string;
  feedback_note: string | null;
  created_at: string;
  source?: "live" | "local_fallback";
  error?: string;
}

export interface AudioAsset {
  id: string;
  content_item_id: string;
  draft_id: string | null;
  source_text: string;
  voice_id: string;
  provider: string;
  audio_url: string;
  duration_ms: number;
  memory_citations: MemoryCitation[];
  confidence_flag: boolean;
  confidence_reason: string | null;
  status: string;
  feedback_note: string | null;
  created_at: string;
  source?: "live" | "local_fallback";
}

export interface OpenCampaign {
  campaign_id: string;
  content_item_id: string;
  content_preview: string;
  planned_formats: string[];
  completed_formats: string[];
  outstanding_formats: string[];
  last_touched_at: string;
  hours_open: number;
  stale: boolean;
}

export interface MemoryGraphNode {
  id: string;
  type: "memory" | "draft" | "image" | "audio" | "video";
  category: string;
  modality: string;
  label?: string;
  format?: string | null;
  content?: string;
  created_at: string;
}

export interface MemoryGraphEdge {
  from: string;
  to: string;
}

export interface AssetCard {
  id: string;
  type: "TEXT" | "IMAGE" | "VOICE" | "VIDEO";
  provider: string;
  cost: string;
  ratioOrDuration: string;
  color: string;
  url?: string;
}

export interface VideoScene {
  narration: string;
  visual: string;
  image_url: string;
  audio_url: string;
  start_ms: number;
  end_ms: number;
}

export interface VideoProject {
  id: string;
  content_item_id: string;
  draft_id: string | null;
  script: string;
  scenes: VideoScene[];
  duration_ms: number;
  video_url: string;
  srt_url: string | null;
  memory_citations: MemoryCitation[];
  confidence_flag: boolean;
  confidence_reason: string | null;
  status: string;
  feedback_note: string | null;
  created_at: string;
  source?: "live" | "local_fallback";
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `request failed: ${res.status}`);
  }
  return body as T;
}

// ---------- Helpers ----------

export function mediaUrl(relativePath: string): string {
  if (!relativePath) return relativePath;
  return relativePath.startsWith("http") ? relativePath : `${API_BASE}${relativePath}`;
}

const FORMAT_LABELS: Record<string, string> = {
  x_thread: "X thread",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  shorts_script: "Shorts script",
};

export function formatLabel(f: string): string {
  return FORMAT_LABELS[f] || f;
}

export function formatHoursOpen(hours: number): string {
  if (hours < 1) return "less than an hour";
  if (hours < 48) return `${Math.round(hours)} hour${Math.round(hours) === 1 ? "" : "s"}`;
  return `${Math.round(hours / 24)} day${Math.round(hours / 24) === 1 ? "" : "s"}`;
}

// ---------- Creator ----------

export function getCreator(): Promise<Creator> {
  return api<Creator>("/api/creator");
}

export function updateCreator(body: { name?: string; platforms?: string[] }): Promise<Creator> {
  return api<Creator>("/api/creator", { method: "PUT", body: JSON.stringify(body) });
}

// ---------- Content ----------

export function createContent(body: {
  raw_text: string;
  formats: FormatValue[];
}): Promise<{ content_item: ContentItem; campaign: Campaign }> {
  return api("/api/content", { method: "POST", body: JSON.stringify(body) });
}

export function listContent(): Promise<ContentItem[]> {
  return api<ContentItem[]>("/api/content");
}

export function generateDrafts(
  contentId: string,
  body?: { formats?: FormatValue[]; allowLocalFallback?: boolean }
): Promise<{ drafts: Draft[] }> {
  return api(`/api/content/${contentId}/generate`, { method: "POST", body: JSON.stringify(body || {}) });
}

export function getDrafts(contentId: string): Promise<Draft[]> {
  return api<Draft[]>(`/api/content/${contentId}/drafts`);
}

export function submitDraftFeedback(
  draftId: string,
  body: { status: FeedbackStatus; note?: string }
): Promise<Draft> {
  return api(`/api/drafts/${draftId}/feedback`, { method: "POST", body: JSON.stringify(body) });
}

export function getDiff(contentId: string, format: FormatValue): Promise<Draft[]> {
  return api<Draft[]>(`/api/content/${contentId}/diff?format=${encodeURIComponent(format)}`);
}

// 404 here means "no draft for this format yet" — an expected empty state,
// not an error, so callers get `null` instead of a thrown exception.
export async function getScore(
  contentId: string,
  format: FormatValue
): Promise<{ score: number | null; basis: number } | null> {
  const res = await fetch(`${API_BASE}/api/content/${contentId}/score?format=${encodeURIComponent(format)}`);
  if (res.status === 404) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `request failed: ${res.status}`);
  return body;
}

// ---------- Images ----------

export function generateImages(
  contentId: string,
  body: { platforms: FormatValue[]; allowLocalFallback?: boolean }
): Promise<{ images: ImageAsset[] }> {
  return api(`/api/content/${contentId}/images`, { method: "POST", body: JSON.stringify(body) });
}

export function getImages(contentId: string): Promise<ImageAsset[]> {
  return api<ImageAsset[]>(`/api/content/${contentId}/images`);
}

export function submitImageFeedback(
  imageId: string,
  body: { status: FeedbackStatus; note?: string }
): Promise<ImageAsset> {
  return api(`/api/images/${imageId}/feedback`, { method: "POST", body: JSON.stringify(body) });
}

// ---------- Voice ----------

export function generateVoice(
  contentId: string,
  body?: { text?: string; draft_id?: string; allowLocalFallback?: boolean }
): Promise<AudioAsset> {
  return api(`/api/content/${contentId}/voice`, { method: "POST", body: JSON.stringify(body || {}) });
}

export function getVoice(contentId: string): Promise<AudioAsset[]> {
  return api<AudioAsset[]>(`/api/content/${contentId}/voice`);
}

export function submitVoiceFeedback(
  audioId: string,
  body: { status: FeedbackStatus; note?: string }
): Promise<AudioAsset> {
  return api(`/api/voice/${audioId}/feedback`, { method: "POST", body: JSON.stringify(body) });
}

// ---------- Video ----------

export function generateVideo(
  contentId: string,
  body?: { draft_id?: string; allowLocalFallback?: boolean }
): Promise<VideoProject> {
  return api(`/api/content/${contentId}/video`, { method: "POST", body: JSON.stringify(body || {}) });
}

export function getVideos(contentId: string): Promise<VideoProject[]> {
  return api<VideoProject[]>(`/api/content/${contentId}/video`);
}

export function submitVideoFeedback(
  videoId: string,
  body: { status: FeedbackStatus; note?: string }
): Promise<VideoProject> {
  return api(`/api/video/${videoId}/feedback`, { method: "POST", body: JSON.stringify(body) });
}

// ---------- Campaigns / Memory ----------

export function getOpenCampaigns(): Promise<OpenCampaign[]> {
  return api<OpenCampaign[]>("/api/campaigns/open");
}

export function getMemoryGraph(): Promise<{ nodes: MemoryGraphNode[]; edges: MemoryGraphEdge[] }> {
  return api("/api/memory-graph");
}

// ---------- Autopilot (autonomous follow-up) ----------

export interface AutopilotStatus {
  runs: number;
  lastRunAt: string | null;
  lastResults: { campaignId: string; format: string; ok: boolean; error: string | null }[];
}

export function getAutopilotStatus(): Promise<AutopilotStatus> {
  return api<AutopilotStatus>("/api/autopilot/status");
}
