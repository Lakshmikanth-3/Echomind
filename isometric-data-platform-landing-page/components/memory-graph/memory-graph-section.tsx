'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';

const MemoryGraphScene = dynamic(() => import('../three/MemoryGraphScene'), { ssr: false });

export function MemoryGraphSection() {
  const [selectedNode, setSelectedNode] = useState<{
    id: number;
    modality: string;
    category: string;
    content: string;
  } | null>(null);

  return (
    <section id="graph" className="relative py-24 bg-[#F0FFF4]/20 border-y border-[#90EE90]/20 overflow-hidden flex flex-col items-center">
      <div className="container mx-auto px-6 max-w-5xl text-center z-10">
        <span className="inline-block px-4 py-1.5 rounded-full bg-[#F0FFF4] text-[#2E8B57] text-xs font-semibold uppercase tracking-widest mb-4">
          Brand Voice Memory
        </span>
        <h2 className="display-text text-4xl md:text-6xl font-normal text-em-charcoal mb-6 italic">
          Explore Your On-Chain Memory Graph
        </h2>
        <p className="text-muted-foreground max-w-xl mx-auto mb-12 font-medium">
          Your brand voice is a dynamic, living memory graph. Click on any of the modality nodes to reveal stored tone guides, rules, and preferences.
        </p>
      </div>

      <div className="w-full max-w-5xl h-[500px] border border-[#90EE90]/20 rounded-2xl overflow-hidden bg-white shadow-sm relative flex">
        <div className="flex-grow h-full">
          <MemoryGraphScene onNodeSelect={setSelectedNode} />
        </div>

        {/* Selected Node Sidebar Overlay */}
        <AnimatePresence>
          {selectedNode && (
            <motion.div
              initial={{ x: 300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 300, opacity: 0 }}
              className="absolute right-0 top-0 bottom-0 w-80 bg-white/95 backdrop-blur-md border-l border-[#90EE90]/20 p-6 flex flex-col justify-between shadow-2xl z-20"
            >
              <div>
                <div className="flex justify-between items-center mb-6">
                  <span className="accent-text text-xs font-bold uppercase tracking-wider">{selectedNode.modality}</span>
                  <button
                    onClick={() => setSelectedNode(null)}
                    className="text-muted-foreground hover:text-em-charcoal font-bold text-sm"
                  >
                    Close ×
                  </button>
                </div>

                <span className="text-[10px] font-bold text-[#2E8B57] uppercase tracking-widest mb-2 block">
                  Category: {selectedNode.category}
                </span>

                <h4 className="display-text text-2xl font-normal text-em-charcoal italic mb-4">
                  Stored Memory
                </h4>

                <p className="text-sm text-em-charcoal leading-relaxed">
                  "{selectedNode.content}"
                </p>
              </div>

              <div className="text-[10px] text-muted-foreground border-t border-[#90EE90]/10 pt-4">
                Memory ID: #{selectedNode.id} · Provenance: Polygon Amoy Event Log
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
export default MemoryGraphSection;
