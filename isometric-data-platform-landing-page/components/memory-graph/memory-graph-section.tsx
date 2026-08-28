'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { getMemoryGraph, type MemoryGraphNode, type MemoryGraphEdge } from '@/lib/api';
import { useRefreshListener } from '@/lib/refresh-bus';

const MemoryGraphScene = dynamic(() => import('../three/MemoryGraphScene'), { ssr: false });

interface SelectedNode {
  id: string;
  modality: string;
  category: string;
  content: string;
  createdAt?: string;
}

function synthesizeContent(node: MemoryGraphNode): string {
  if (node.type === 'memory') return node.content || '';
  if (node.type === 'draft') return `Generated draft: ${node.label || ''}`;
  if (node.type === 'image') return `Generated image: ${node.label || ''}`;
  if (node.type === 'video') return `Generated video: ${node.label || ''}`;
  return `Generated voiceover: ${node.label || ''}`;
}

export function MemoryGraphSection() {
  const [selectedNode, setSelectedNode] = useState<SelectedNode | null>(null);
  const [nodes, setNodes] = useState<MemoryGraphNode[]>([]);
  const [edges, setEdges] = useState<MemoryGraphEdge[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    getMemoryGraph().then(({ nodes, edges }) => {
      setNodes(nodes);
      setEdges(edges);
      setLoading(false);
    });
  };

  useEffect(() => {
    load();
  }, []);
  useRefreshListener(load);

  function handleNodeSelect(node: MemoryGraphNode | null) {
    if (!node) {
      setSelectedNode(null);
      return;
    }
    setSelectedNode({
      id: node.id,
      modality: node.modality,
      category: node.category,
      content: synthesizeContent(node),
      createdAt: node.created_at,
    });
  }

  return (
    <section id="graph" className="relative py-24 bg-gradient-to-b from-[#06120B] via-[#0A1A10] to-[#06120B] border-y border-emerald-900/40 text-slate-100 overflow-hidden flex flex-col items-center">
      {/* Background glow radial grid */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-emerald-950/40 via-transparent to-transparent pointer-events-none" />

      <div className="container mx-auto px-6 max-w-5xl text-center z-10">
        <span className="inline-block px-4 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-500/30 text-emerald-400 text-xs font-semibold uppercase tracking-widest mb-4 backdrop-blur-md">
          Brand Voice Neural Graph
        </span>
        <h2 className="text-4xl md:text-6xl font-normal text-white mb-6 italic tracking-tight font-serif">
          Explore Your Brand Memory Network
        </h2>
        <p className="text-slate-400 max-w-xl mx-auto mb-12 text-sm leading-relaxed font-medium">
          Your brand voice is a living, multi-modal knowledge graph. Rotate and click any node to inspect learned tone preferences, rules, and cited examples.
        </p>
      </div>

      <div className="w-full max-w-5xl h-[520px] border border-emerald-900/50 rounded-2xl overflow-hidden bg-slate-950/90 shadow-2xl relative flex z-10">
        <div className="flex-grow h-full flex items-center justify-center">
          {loading ? (
            <p className="text-sm text-emerald-400/80 animate-pulse">Loading neural graph...</p>
          ) : nodes.length === 0 ? (
            <div className="max-w-sm text-center px-6 py-8 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="w-12 h-12 rounded-full bg-emerald-950/80 text-emerald-400 flex items-center justify-center mx-auto mb-3 text-xl">
                🧠
              </div>
              <h4 className="text-white font-medium mb-1">No Brand Memories Stored Yet</h4>
              <p className="text-xs text-slate-400">
                Approve or reject content in the Studio to automatically extract brand memory nodes.
              </p>
            </div>
          ) : (
            <MemoryGraphScene
              nodes={nodes}
              links={edges}
              selectedNodeId={selectedNode?.id}
              onNodeSelect={handleNodeSelect}
            />
          )}
        </div>

        {/* Selected Node Sidebar Drawer */}
        <AnimatePresence>
          {selectedNode && (
            <motion.div
              initial={{ x: 340, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 340, opacity: 0 }}
              className="absolute right-0 top-0 bottom-0 w-80 bg-slate-900/95 backdrop-blur-xl border-l border-emerald-900/50 p-6 flex flex-col justify-between shadow-2xl z-20"
            >
              <div>
                <div className="flex justify-between items-center mb-6">
                  <span className="px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-emerald-950 text-emerald-400 border border-emerald-800/60">
                    {selectedNode.modality}
                  </span>
                  <button
                    onClick={() => setSelectedNode(null)}
                    className="text-slate-400 hover:text-white transition-colors text-sm font-semibold px-2 py-1 rounded hover:bg-slate-800"
                  >
                    Close ×
                  </button>
                </div>

                <span className="text-[10px] font-semibold text-emerald-500 uppercase tracking-widest mb-2 block">
                  Category: {selectedNode.category}
                </span>

                <h4 className="text-xl font-normal text-white italic mb-4 font-serif">
                  Memory Details
                </h4>

                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-xs text-slate-200 leading-relaxed max-h-[220px] overflow-y-auto">
                  "{selectedNode.content}"
                </div>
              </div>

              <div className="text-[10px] text-slate-500 border-t border-slate-800 pt-4 flex items-center justify-between">
                <span>Node ID: {selectedNode.id.slice(0, 8)}…</span>
                <span>Scope: Active Creator</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
export default MemoryGraphSection;
