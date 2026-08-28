'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FeedbackControls } from './feedback-controls';
import { mediaUrl, submitVoiceFeedback, type AudioAsset } from '@/lib/api';

export function AudioCard({ audio, onChanged }: { audio: AudioAsset; onChanged: () => void }) {
  async function handleFeedback(status: 'approved' | 'rejected' | 'edited', note?: string) {
    await submitVoiceFeedback(audio.id, { status, note });
    onChanged();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between p-4 pb-0">
        <div className="flex items-center gap-2">
          <Badge variant="outline">voiceover</Badge>
          {audio.source === 'local_fallback' && (
            <span className="text-[10px] text-muted-foreground/70" title={audio.confidence_reason || undefined}>
              locally built
            </span>
          )}
        </div>
        <Badge variant={audio.status === 'approved' ? 'default' : audio.status === 'rejected' ? 'destructive' : 'outline'}>
          {audio.status}
        </Badge>
      </CardHeader>
      <CardContent className="p-4">
        <audio controls src={mediaUrl(audio.audio_url)} className="w-full" />
        <p className="text-xs text-muted-foreground mt-2">
          voice: {audio.voice_id} · {audio.provider} · ~{Math.round((audio.duration_ms || 0) / 1000)}s (estimated)
        </p>

        <FeedbackControls
          confidenceFlag={audio.confidence_flag}
          confidenceReason={audio.confidence_reason}
          citations={audio.memory_citations}
          onApprove={() => handleFeedback('approved')}
          onReject={(note) => handleFeedback('rejected', note)}
          onEdit={(note) => handleFeedback('edited', note)}
        />
      </CardContent>
    </Card>
  );
}
