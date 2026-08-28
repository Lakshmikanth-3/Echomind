'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DraftCard } from './draft-card';
import { ImagesTab } from './images-tab';
import { VoiceTab } from './voice-tab';
import { VideoTab } from './video-tab';
import type { Draft, ImageAsset, AudioAsset, VideoProject } from '@/lib/api';

export function StudioTabs({
  contentId,
  drafts,
  images,
  voice,
  videos,
  onDraftsChanged,
  onImagesChanged,
  onVoiceChanged,
  onVideosChanged,
}: {
  contentId: string;
  drafts: Draft[];
  images: ImageAsset[];
  voice: AudioAsset[];
  videos: VideoProject[];
  onDraftsChanged: () => void;
  onImagesChanged: () => void;
  onVoiceChanged: () => void;
  onVideosChanged: () => void;
}) {
  return (
    <Tabs defaultValue="drafts">
      <TabsList>
        <TabsTrigger value="drafts">Drafts</TabsTrigger>
        <TabsTrigger value="images">Images</TabsTrigger>
        <TabsTrigger value="voice">Voice</TabsTrigger>
        <TabsTrigger value="video">Video</TabsTrigger>
      </TabsList>

      <TabsContent value="drafts" className="space-y-4">
        {drafts.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-8">No drafts yet for this content item.</div>
        ) : (
          drafts.map((d) => <DraftCard key={d.id} draft={d} onChanged={onDraftsChanged} />)
        )}
      </TabsContent>

      <TabsContent value="images">
        <ImagesTab contentId={contentId} images={images} onChanged={onImagesChanged} />
      </TabsContent>

      <TabsContent value="voice">
        <VoiceTab contentId={contentId} voice={voice} onChanged={onVoiceChanged} />
      </TabsContent>

      <TabsContent value="video">
        <VideoTab contentId={contentId} videos={videos} onChanged={onVideosChanged} />
      </TabsContent>
    </Tabs>
  );
}
