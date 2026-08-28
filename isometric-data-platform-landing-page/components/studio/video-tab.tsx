'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FeedbackControls } from './feedback-controls';
import { generateVideo, mediaUrl, submitVideoFeedback, type VideoProject } from '@/lib/api';

// Real pipeline: shorts_script draft -> LLM scene breakdown -> per-scene
// image + narration -> ffmpeg assembly. Genuinely "AI-assembled video"
// (script + AI images + AI voice, programmatically edited), not a
// generative-video model — see README §16.
export function VideoTab({
  contentId,
  videos,
  onChanged,
}: {
  contentId: string;
  videos: VideoProject[];
  onChanged: () => void;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  async function handleGenerate() {
    setIsGenerating(true);
    setStatus('Assembling video — scene breakdown, per-scene images + narration, then ffmpeg. This takes a few minutes.');
    try {
      await generateVideo(contentId, { allowLocalFallback: true });
      setStatus('Video assembled.');
      onChanged();
    } catch (err) {
      setStatus(`Error: ${(err as Error).message}`);
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Requires a Shorts/Reels script draft. Breaks it into scenes, generates a real image + narration per scene, then assembles a real .mp4 with ffmpeg — a script + AI images + AI voice, programmatically edited, not a generative-video model.
      </p>
      <Button onClick={handleGenerate} disabled={isGenerating} className="bg-em-dark-green hover:bg-[#256e46]">
        {isGenerating ? 'Assembling (this takes a few minutes)...' : 'Generate video'}
      </Button>
      {status && <p className="text-xs text-muted-foreground">{status}</p>}

      {videos.length === 0 ? (
        <div className="text-sm text-muted-foreground text-center py-8">No videos yet for this content item.</div>
      ) : (
        <div className="flex flex-col gap-6">
          {videos.map((v) => (
            <VideoCard key={v.id} video={v} onChanged={onChanged} />
          ))}
        </div>
      )}
    </div>
  );
}

function VideoCard({ video, onChanged }: { video: VideoProject; onChanged: () => void }) {
  const [scenesOpen, setScenesOpen] = useState(false);

  async function handleFeedback(status: 'approved' | 'rejected' | 'edited', note?: string) {
    await submitVideoFeedback(video.id, { status, note });
    onChanged();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between p-4 pb-0">
        <div className="flex items-center gap-2">
          <Badge variant="outline">{video.scenes.length} scenes · ~{Math.round((video.duration_ms || 0) / 1000)}s</Badge>
          {video.source === 'local_fallback' && (
            <span className="text-[10px] text-muted-foreground/70" title={video.confidence_reason || undefined}>
              locally built
            </span>
          )}
        </div>
        <Badge variant={video.status === 'approved' ? 'default' : video.status === 'rejected' ? 'destructive' : 'outline'}>
          {video.status}
        </Badge>
      </CardHeader>
      <CardContent className="p-4">
        <video controls src={mediaUrl(video.video_url)} className="w-full max-w-xs mx-auto rounded-md border border-[#90EE90]/20" />
        {video.srt_url && (
          <a href={mediaUrl(video.srt_url)} download className="block text-xs text-em-dark-green underline mt-2 text-center">
            Download captions (.srt)
          </a>
        )}

        <button onClick={() => setScenesOpen(!scenesOpen)} className="text-xs text-em-dark-green underline mt-3 block">
          {scenesOpen ? 'Hide scene breakdown' : `Show scene breakdown (${video.scenes.length})`}
        </button>
        {scenesOpen && (
          <div className="mt-3 space-y-3 max-h-72 overflow-y-auto pr-1">
            {video.scenes.map((s, i) => (
              <div key={i} className="flex gap-3 border border-[#90EE90]/20 rounded-md p-2">
                <img src={mediaUrl(s.image_url)} alt={`scene ${i + 1}`} className="w-16 h-28 object-cover rounded" />
                <div className="text-xs flex-1">
                  <div className="font-semibold text-em-dark-green mb-1">Scene {i + 1}</div>
                  <div className="text-em-charcoal mb-1">{s.narration}</div>
                  <div className="text-muted-foreground italic">{s.visual}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        <FeedbackControls
          confidenceFlag={video.confidence_flag}
          confidenceReason={video.confidence_reason}
          citations={video.memory_citations}
          onApprove={() => handleFeedback('approved')}
          onReject={(note) => handleFeedback('rejected', note)}
          onEdit={(note) => handleFeedback('edited', note)}
        />
      </CardContent>
    </Card>
  );
}
