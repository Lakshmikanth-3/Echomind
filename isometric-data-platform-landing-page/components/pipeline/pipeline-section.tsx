'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';

const PipelineTunnelScene = dynamic(() => import('../three/PipelineTunnelScene'), { ssr: false });

export function PipelineSection() {
  return (
    <section id="pipeline" className="relative py-24 bg-white overflow-hidden flex flex-col items-center">
      <div className="container mx-auto px-6 max-w-5xl text-center z-10">
        <span className="inline-block px-4 py-1.5 rounded-full bg-[#F0FFF4] text-[#2E8B57] text-xs font-semibold uppercase tracking-widest mb-4">
          Pipeline Flow
        </span>
        <h2 className="display-text text-4xl md:text-6xl font-normal text-em-charcoal mb-6 italic">
          Continuous Content Assembly
        </h2>
        <p className="text-muted-foreground max-w-xl mx-auto mb-12 font-medium">
          Watch your assets transform dynamically from raw ingestion through understanding, memory lookup, and media generation — ready for you to review and approve.
        </p>
      </div>

      <div className="w-full max-w-4xl h-[500px] border border-[#90EE90]/20 rounded-2xl overflow-hidden bg-white shadow-sm relative">
        <PipelineTunnelScene />

        {/* Labels Overlay */}
        <div className="absolute inset-0 pointer-events-none flex justify-between items-center px-12">
          <span className="display-text text-lg text-em-dark-green bg-white/90 border border-[#90EE90]/20 px-3 py-1 rounded-md shadow-sm italic">Ingest</span>
          <span className="display-text text-lg text-em-dark-green bg-white/90 border border-[#90EE90]/20 px-3 py-1 rounded-md shadow-sm italic">Generate</span>
          <span className="display-text text-lg text-em-dark-green bg-white/90 border border-[#90EE90]/20 px-3 py-1 rounded-md shadow-sm italic">Review</span>
        </div>
      </div>
    </section>
  );
}
export default PipelineSection;
