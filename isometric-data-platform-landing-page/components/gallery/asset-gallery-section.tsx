'use client';

import React from 'react';
import dynamic from 'next/dynamic';

const AssetGalleryScene = dynamic(() => import('../three/AssetGalleryScene'), { ssr: false });

export function AssetGallerySection() {
  return (
    <section id="gallery" className="relative py-24 bg-white overflow-hidden flex flex-col items-center">
      <div className="container mx-auto px-6 max-w-5xl text-center z-10">
        <span className="inline-block px-4 py-1.5 rounded-full bg-[#F0FFF4] text-[#2E8B57] text-xs font-semibold uppercase tracking-widest mb-4">
          Generated Media
        </span>
        <h2 className="display-text text-4xl md:text-6xl font-normal text-em-charcoal mb-6 italic">
          On-Chain Asset Provenance
        </h2>
        <p className="text-muted-foreground max-w-xl mx-auto mb-12 font-medium">
          Every text draft, high-res image, synth voiceover, and video clip is logged with immutable cryptographic hashes. Drag and rotate to inspect cards.
        </p>
      </div>

      <div className="w-full max-w-5xl h-[500px] border border-[#90EE90]/20 rounded-2xl overflow-hidden bg-white shadow-sm relative">
        <AssetGalleryScene />

        {/* Info Legend overlay */}
        <div className="absolute bottom-6 left-6 pointer-events-none bg-white/95 border border-[#90EE90]/20 p-4 rounded-lg shadow-sm max-w-xs text-[10px] text-muted-foreground flex flex-col gap-1">
          <span className="font-semibold uppercase tracking-wider text-em-dark-green text-[11px] mb-1">Interactive Legend</span>
          <span>• Hover to tilt cards & highlight borders</span>
          <span>• Drag canvas to rotate camera angle</span>
          <span>• Real-time Polygon testnet attestation logs</span>
        </div>
      </div>
    </section>
  );
}
export default AssetGallerySection;
