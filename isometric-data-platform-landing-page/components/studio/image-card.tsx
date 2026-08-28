'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { FeedbackControls } from './feedback-controls';
import { formatLabel, mediaUrl, submitImageFeedback, type ImageAsset } from '@/lib/api';

export function ImageCard({ image, onChanged }: { image: ImageAsset; onChanged: () => void }) {
  async function handleFeedback(status: 'approved' | 'rejected' | 'edited', note?: string) {
    await submitImageFeedback(image.id, { status, note });
    onChanged();
  }

  if (image.error) {
    return (
      <Card>
        <CardContent className="p-4 text-sm text-destructive">Failed: {image.error}</CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between p-4 pb-0">
        <div className="flex items-center gap-2">
          <Badge variant="outline">{formatLabel(image.platform)}</Badge>
          {image.source === 'local_fallback' && (
            <span className="text-[10px] text-muted-foreground/70" title={image.confidence_reason || undefined}>
              locally built
            </span>
          )}
        </div>
        <Badge variant={image.status === 'approved' ? 'default' : image.status === 'rejected' ? 'destructive' : 'outline'}>
          {image.status}
        </Badge>
      </CardHeader>
      <CardContent className="p-4">
        <img
          src={mediaUrl(image.image_url)}
          alt={`${image.platform} generated image`}
          className="w-full rounded-md border border-[#90EE90]/20"
        />
        <p className="text-xs text-muted-foreground mt-2">
          {image.aspect_ratio} · {image.provider} · ${(image.cost_usd || 0).toFixed(3)}
        </p>

        <FeedbackControls
          confidenceFlag={image.confidence_flag}
          confidenceReason={image.confidence_reason}
          citations={image.memory_citations}
          onApprove={() => handleFeedback('approved')}
          onReject={(note) => handleFeedback('rejected', note)}
          onEdit={(note) => handleFeedback('edited', note)}
        />
      </CardContent>
    </Card>
  );
}
