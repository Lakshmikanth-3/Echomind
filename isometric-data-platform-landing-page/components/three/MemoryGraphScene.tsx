'use client';

import React, { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import type { MemoryGraphNode as GraphNode, MemoryGraphEdge as GraphEdge } from '@/lib/api';

// ─── Vibrant Palette per Modality & Category ────────────────────────────────
const ModalityColors: Record<string, string> = {
  text: '#10B981',       // Emerald Mint
  visual: '#06B6D4',     // Cyan Blue
  voice: '#A855F7',      // Electric Violet
  video: '#F59E0B',      // Warm Amber
  memory: '#84CC16',     // Neon Lime
};

const FallbackColor = '#10B981';

export type { GraphNode, GraphEdge };

function NodeMesh({
  node,
  position,
  hovered,
  selected,
  onPointerOver,
  onPointerOut,
  onClick,
}: {
  node: GraphNode;
  position: THREE.Vector3;
  hovered: boolean;
  selected: boolean;
  onPointerOver: () => void;
  onPointerOut: () => void;
  onClick: () => void;
}) {
  const color = ModalityColors[node.modality] || ModalityColors[node.type] || FallbackColor;
  const isMemory = node.type === 'memory';
  const size = isMemory ? 0.32 : 0.24;

  return (
    <group position={position}>
      <mesh
        onPointerOver={(e) => {
          e.stopPropagation();
          onPointerOver();
        }}
        onPointerOut={onPointerOut}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        scale={selected ? 1.5 : hovered ? 1.3 : 1}
      >
        <sphereGeometry args={[size, 32, 32]} />
        <meshStandardMaterial
          color={color}
          roughness={0.15}
          metalness={0.3}
          emissive={color}
          emissiveIntensity={hovered || selected ? 0.7 : isMemory ? 0.35 : 0.2}
        />
      </mesh>

      {/* Floating 3D Badge Label */}
      {(hovered || selected || isMemory) && (
        <Html
          position={[0, size + 0.25, 0]}
          center
          distanceFactor={10}
          style={{ pointerEvents: 'none' }}
        >
          <div
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium tracking-wide whitespace-nowrap shadow-lg backdrop-blur-md transition-all duration-200 border ${
              selected
                ? 'bg-emerald-950/90 text-emerald-300 border-emerald-400 ring-2 ring-emerald-400/50 scale-110'
                : hovered
                ? 'bg-slate-900/90 text-white border-slate-700 scale-105'
                : 'bg-slate-950/70 text-slate-200 border-slate-800/80 opacity-90'
            }`}
          >
            <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: color }} />
            {node.label || node.category || node.format || node.type}
          </div>
        </Html>
      )}
    </group>
  );
}

function GraphContent({
  nodes,
  links,
  selectedId,
  onNodeSelect,
}: {
  nodes: GraphNode[];
  links: GraphEdge[];
  selectedId: string | null;
  onNodeSelect: (node: GraphNode | null) => void;
}) {
  const nodesRef = useRef<THREE.Group>(null);
  const linksRef = useRef<THREE.LineSegments>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const idToIndex = useMemo(() => {
    const m = new Map<string, number>();
    nodes.forEach((n, i) => m.set(n.id, i));
    return m;
  }, [nodes]);

  const initialPositions = useMemo(() => {
    return nodes.map((_, idx) => {
      const angle = (idx / Math.max(nodes.length, 1)) * Math.PI * 2;
      const radius = 3.2 + (idx % 3) * 0.7;
      return new THREE.Vector3(
        radius * Math.cos(angle),
        ((idx % 5) - 2) * 0.8,
        radius * Math.sin(angle)
      );
    });
  }, [nodes]);

  // Relaxation physics simulation
  useFrame(() => {
    if (!nodesRef.current) return;
    const meshes = nodesRef.current.children;

    for (let i = 0; i < nodes.length; i++) {
      if (!meshes[i]) continue;
      const posI = meshes[i].position;
      const force = new THREE.Vector3();

      for (let j = 0; j < nodes.length; j++) {
        if (i === j || !meshes[j]) continue;
        const posJ = meshes[j].position;
        const dir = new THREE.Vector3().subVectors(posI, posJ);
        const dist = dir.length();
        if (dist < 0.1) continue;

        dir.normalize();
        force.addScaledVector(dir, 0.025 / (dist * dist));
      }

      const centerDir = new THREE.Vector3().set(0, 0, 0).sub(posI);
      force.addScaledVector(centerDir, 0.004);

      posI.add(force);
    }

    // Spring attraction along links
    for (const link of links) {
      const srcIdx = idToIndex.get(link.from);
      const tgtIdx = idToIndex.get(link.to);
      if (srcIdx === undefined || tgtIdx === undefined || !meshes[srcIdx] || !meshes[tgtIdx]) continue;

      const posSrc = meshes[srcIdx].position;
      const posTgt = meshes[tgtIdx].position;
      const dir = new THREE.Vector3().subVectors(posTgt, posSrc);
      const dist = dir.length();

      const targetLen = 1.8;
      const springK = 0.012;
      const diff = dist - targetLen;

      dir.normalize();
      posSrc.addScaledVector(dir, diff * springK);
      posTgt.addScaledVector(dir, -diff * springK);
    }

    // Update link lines geometry
    if (linksRef.current) {
      const positionsAttr = linksRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const array = positionsAttr.array as Float32Array;

      links.forEach((link, idx) => {
        const srcIdx = idToIndex.get(link.from);
        const tgtIdx = idToIndex.get(link.to);
        if (srcIdx === undefined || tgtIdx === undefined || !meshes[srcIdx] || !meshes[tgtIdx]) return;

        const posSrc = meshes[srcIdx].position;
        const posTgt = meshes[tgtIdx].position;

        array[idx * 6] = posSrc.x;
        array[idx * 6 + 1] = posSrc.y;
        array[idx * 6 + 2] = posSrc.z;

        array[idx * 6 + 3] = posTgt.x;
        array[idx * 6 + 4] = posTgt.y;
        array[idx * 6 + 5] = posTgt.z;
      });

      positionsAttr.needsUpdate = true;
    }
  });

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[10, 15, 10]} intensity={1.4} />
      <pointLight position={[-10, -10, -5]} intensity={0.8} color="#06B6D4" />
      <pointLight position={[10, 10, 5]} intensity={0.8} color="#10B981" />

      {/* Nodes */}
      <group ref={nodesRef}>
        {nodes.map((node, idx) => (
          <NodeMesh
            key={node.id}
            node={node}
            position={initialPositions[idx]}
            hovered={hoveredId === node.id}
            selected={selectedId === node.id}
            onPointerOver={() => setHoveredId(node.id)}
            onPointerOut={() => setHoveredId(null)}
            onClick={() => onNodeSelect(node)}
          />
        ))}
      </group>

      {/* Connections (Links) */}
      <lineSegments ref={linksRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[new Float32Array(links.length * 6), 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial color="#34D399" opacity={0.35} transparent linewidth={1.5} />
      </lineSegments>

      <OrbitControls enableZoom={true} enablePan={true} autoRotate autoRotateSpeed={0.5} />
    </>
  );
}

export default function MemoryGraphScene({
  nodes,
  links,
  selectedNodeId,
  onNodeSelect,
}: {
  nodes: GraphNode[];
  links: GraphEdge[];
  selectedNodeId?: string | null;
  onNodeSelect: (node: GraphNode | null) => void;
}) {
  return (
    <div className="w-full h-full min-h-[480px] rounded-2xl overflow-hidden bg-slate-950/80 border border-slate-800/80 shadow-2xl relative">
      <Canvas camera={{ position: [0, 0, 7.5], fov: 55 }}>
        <GraphContent
          nodes={nodes}
          links={links}
          selectedId={selectedNodeId || null}
          onNodeSelect={onNodeSelect}
        />
      </Canvas>

      {/* Overlay Canvas Controls Info */}
      <div className="absolute bottom-3 left-3 bg-slate-900/80 backdrop-blur-md border border-slate-800 px-3 py-1.5 rounded-lg text-[11px] text-slate-400 flex items-center gap-3">
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#84CC16]" /> Memory Guidelines</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#10B981]" /> Text Drafts</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#06B6D4]" /> Visual</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-[#A855F7]" /> Voice</span>
      </div>
    </div>
  );
}
