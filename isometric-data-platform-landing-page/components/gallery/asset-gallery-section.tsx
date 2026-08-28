'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { listContent, getDrafts, getImages, getVoice, getVideos, mediaUrl, formatLabel, type AssetCard } from '@/lib/api';
import { useRefreshListener } from '@/lib/refresh-bus';

const AssetGalleryScene = dynamic(() => import('../three/AssetGalleryScene'), { ssr: false });

async function loadAssetCards(): Promise<AssetCard[]> {
  const items = await listContent();
  const recent = items.slice(0, 5);
  const perItem = await Promise.all(
    recent.map(async (item) => {
      const [drafts, images, voice, videos] = await Promise.all([
        getDrafts(item.id),
        getImages(item.id),
        getVoice(item.id),
        getVideos(item.id),
      ]);
      return { drafts, images, voice, videos };
    })
  );

  const cards: AssetCard[] = [];
  for (const { drafts, images, voice, videos } of perItem) {
    for (const d of drafts.filter((d) => !d.error)) {
      cards.push({
        id: d.id,
        type: 'TEXT',
        provider: 'Minds Messaging API',
        cost: '$0.000',
        ratioOrDuration: formatLabel(d.format),
        color: '#10B981',
      });
    }
    for (const img of images.filter((i) => !i.error)) {
      cards.push({
        id: img.id,
        type: 'IMAGE',
        provider: img.provider || 'Pollinations.ai',
        cost: `$${(img.cost_usd || 0).toFixed(3)}`,
        ratioOrDuration: img.aspect_ratio,
        color: '#06B6D4',
        url: mediaUrl(img.image_url),
      });
    }
    for (const a of voice) {
      cards.push({
        id: a.id,
        type: 'VOICE',
        provider: a.provider || 'Microsoft Edge TTS',
        cost: '$0.000',
        ratioOrDuration: `~${Math.round((a.duration_ms || 0) / 1000)}s`,
        color: '#A855F7',
        url: mediaUrl(a.audio_url),
      });
    }
    for (const v of videos) {
      cards.push({
        id: v.id,
        type: 'VIDEO',
        provider: 'ffmpeg (scene assembly)',
        cost: '$0.000',
        ratioOrDuration: `~${Math.round((v.duration_ms || 0) / 1000)}s`,
        color: '#F59E0B',
        url: mediaUrl(v.video_url),
      });
    }
  }
  return cards.slice(0, 12);
}

export function AssetGallerySection() {
  const [cards, setCards] = useState<AssetCard[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    loadAssetCards().then((c) => {
      setCards(c);
      setLoading(false);
    });
  };

  useEffect(() => {
    load();
  }, []);
  useRefreshListener(load);

  return (
    <section id="gallery" className="relative py-24 bg-gradient-to-b from-[#06120B] to-[#040C07] text-slate-100 overflow-hidden flex flex-col items-center">
      <div className="container mx-auto px-6 max-w-5xl text-center z-10">
        <span className="inline-block px-4 py-1.5 rounded-full bg-cyan-950/80 border border-cyan-500/30 text-cyan-400 text-xs font-semibold uppercase tracking-widest mb-4 backdrop-blur-md">
          Provenance Asset Vault
        </span>
        <h2 className="text-4xl md:text-6xl font-normal text-white mb-6 italic tracking-tight font-serif">
          Generated Media Asset Gallery
        </h2>
        <p className="text-slate-400 max-w-xl mx-auto mb-12 text-sm leading-relaxed font-medium">
          Every generated draft, image, and voiceover is tracked with its real provider, cost, and cited memory. Hover or drag to inspect 3D cards.
        </p>
      </div>

      <div className="w-full max-w-5xl h-[520px] border border-cyan-900/50 rounded-2xl overflow-hidden bg-slate-950/90 shadow-2xl relative flex items-center justify-center z-10">
        {loading ? (
          <p className="text-sm text-cyan-400/80 animate-pulse">Loading asset gallery...</p>
        ) : cards.length === 0 ? (
          <div className="max-w-sm text-center px-6 py-8 rounded-xl bg-slate-900/70 border border-slate-800">
            <div className="w-12 h-12 rounded-full bg-cyan-950/80 text-cyan-400 flex items-center justify-center mx-auto mb-3 text-xl">
              🎨
            </div>
            <h4 className="text-white font-medium mb-1">No Media Assets Generated Yet</h4>
            <p className="text-xs text-slate-400">
              Create and generate content in the Studio above to populate your 3D asset gallery.
            </p>
          </div>
        ) : (
          <>
            <AssetGalleryScene cards={cards} />
            <div className="absolute bottom-4 left-4 pointer-events-none bg-slate-900/85 backdrop-blur-md border border-slate-800 p-3.5 rounded-xl shadow-xl max-w-xs text-[11px] text-slate-300 flex flex-col gap-1 z-20">
              <span className="font-semibold uppercase tracking-wider text-cyan-400 text-[10px] mb-0.5">3D Interactive Legend</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Hover card for tilt & metallic glow</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-cyan-400" /> Real image & voice previews rendered on card</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-purple-400" /> Free-tier providers — Minds, Pollinations, Edge TTS</span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
export default AssetGallerySection;
