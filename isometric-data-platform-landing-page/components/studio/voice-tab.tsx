'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { AudioCard } from './audio-card';
import { generateVoice, type AudioAsset } from '@/lib/api';

export function VoiceTab({
  contentId,
  voice,
  onChanged,
}: {
  contentId: string;
  voice: AudioAsset[];
  onChanged: () => void;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  async function handleGenerate() {
    setIsGenerating(true);
    setStatus('Generating voiceover — this calls a real text-to-speech API...');
    try {
      await generateVoice(contentId, { allowLocalFallback: true });
      setStatus('Voiceover generated.');
      onChanged();
    } catch (err) {
      setStatus(`Error: ${(err as Error).message}`);
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="space-y-4">
      <Button onClick={handleGenerate} disabled={isGenerating} className="bg-em-dark-green hover:bg-[#256e46]">
        {isGenerating ? 'Generating...' : 'Generate voiceover'}
      </Button>
      {status && <p className="text-xs text-muted-foreground">{status}</p>}

      {voice.length === 0 ? (
        <div className="text-sm text-muted-foreground text-center py-8">No voiceovers yet for this content item.</div>
      ) : (
        <div className="flex flex-col gap-4">
          {voice.map((a) => (
            <AudioCard key={a.id} audio={a} onChanged={onChanged} />
          ))}
        </div>
      )}
    </div>
  );
}
