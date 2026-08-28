'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ImageCard } from './image-card';
import { formatLabel, generateImages, type FormatValue, type ImageAsset } from '@/lib/api';

const IMAGE_PLATFORMS: FormatValue[] = ['instagram', 'x_thread', 'linkedin', 'shorts_script'];

export function ImagesTab({
  contentId,
  images,
  onChanged,
}: {
  contentId: string;
  images: ImageAsset[];
  onChanged: () => void;
}) {
  const [platforms, setPlatforms] = useState<FormatValue[]>(['instagram']);
  const [status, setStatus] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  function togglePlatform(p: FormatValue) {
    setPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  }

  async function handleGenerate() {
    if (!platforms.length) return;
    setIsGenerating(true);
    setStatus(`Generating ${platforms.length} image(s) — this calls a real image generation API...`);
    try {
      const { images: results } = await generateImages(contentId, { platforms, allowLocalFallback: true });
      const failed = results.filter((i) => i.error);
      setStatus(
        failed.length
          ? `Generated ${results.length - failed.length}/${results.length}. Errors: ${failed.map((f) => f.error).join('; ')}`
          : `Generated ${results.length} image(s).`
      );
      onChanged();
    } catch (err) {
      setStatus(`Error: ${(err as Error).message}`);
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4">
        {IMAGE_PLATFORMS.map((p) => (
          <label key={p} className="flex items-center gap-2 text-sm text-em-charcoal">
            <Checkbox checked={platforms.includes(p)} onCheckedChange={() => togglePlatform(p)} />
            {formatLabel(p)}
          </label>
        ))}
      </div>
      <Button onClick={handleGenerate} disabled={isGenerating || !platforms.length} className="bg-em-dark-green hover:bg-[#256e46]">
        {isGenerating ? 'Generating...' : 'Generate images'}
      </Button>
      {status && <p className="text-xs text-muted-foreground">{status}</p>}

      {images.length === 0 ? (
        <div className="text-sm text-muted-foreground text-center py-8">No images yet for this content item.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {images.map((img) => (
            <ImageCard key={img.id} image={img} onChanged={onChanged} />
          ))}
        </div>
      )}
    </div>
  );
}
