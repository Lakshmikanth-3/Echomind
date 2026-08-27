'use client';

import React, { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

// ─── Modality Colors ────────────────────────────────────────────────────────
const ModalityColors: { [key: string]: string } = {
  TEXT: '#90EE90',
  VISUAL: '#00FF7F',
  VIDEO: '#98FB98',
  VOICE: '#FFFFFF',
};

// ─── Demo Memory Data ───────────────────────────────────────────────────────
const DemoNodes = [
  { id: 0, modality: 'TEXT', category: 'TONE', content: 'Brand voice is analytical, witty, and authoritative.' },
  { id: 1, modality: 'TEXT', category: 'BANNED_PHRASE', content: 'Do not use: "synergy", "paradigm shift", "revolutionary".' },
  { id: 2, modality: 'TEXT', category: 'PREFERRED_STRUCTURE', content: 'X threads must start with a hook, followed by 3-5 subpoints.' },
  { id: 3, modality: 'VISUAL', category: 'VISUAL_COLOR', content: 'Primary palette: HSL tailwind mint, sage, neon green.' },
  { id: 4, modality: 'VISUAL', category: 'VISUAL_TYPOGRAPHY', content: 'Display typography: Italic Times New Roman.' },
  { id: 5, modality: 'VISUAL', category: 'VISUAL_STYLE', content: 'Clean, minimalist glassmorphism interface style.' },
  { id: 6, modality: 'VIDEO', category: 'VIDEO_HOOK_STYLE', content: 'First 3 seconds must have a dynamic text pop-up hook.' },
  { id: 7, modality: 'VIDEO', category: 'VIDEO_TRANSITION_STYLE', content: 'Smooth whip-pans and light-leaks only.' },
  { id: 8, modality: 'VOICE', category: 'VOICE_SELECTION', content: 'Narrator voice: ElevenLabs British male (Antony).' },
  { id: 9, modality: 'VOICE', category: 'VOICE_SPEED', content: 'Voice narration speed should be 1.05x normal rate.' },
];

const DemoLinks = [
  { source: 0, target: 1 },
  { source: 0, target: 2 },
  { source: 3, target: 4 },
  { source: 3, target: 5 },
  { source: 6, target: 7 },
  { source: 8, target: 9 },
  // Cross modality connections
  { source: 0, target: 3 },
  { source: 2, target: 6 },
  { source: 1, target: 8 },
];

function GraphContent({ onNodeSelect }: { onNodeSelect: (node: typeof DemoNodes[0] | null) => void }) {
  const nodesRef = useRef<THREE.Group>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);

  // Initialize node positions randomly
  const initialPositions = useMemo(() => {
    return DemoNodes.map((_, idx) => {
      const angle = (idx / DemoNodes.length) * Math.PI * 2;
      const radius = 3.5 + Math.random() * 0.5;
      return new THREE.Vector3(
        radius * Math.cos(angle),
        (Math.random() - 0.5) * 2,
        radius * Math.sin(angle)
      );
    });
  }, []);

  // Simple spring-physics simulation (relaxation layout)
  useFrame(() => {
    if (!nodesRef.current) return;
    const meshes = nodesRef.current.children;

    // 1. Repulsion between all nodes
    for (let i = 0; i < DemoNodes.length; i++) {
      const posI = meshes[i].position;
      const force = new THREE.Vector3();

      for (let j = 0; j < DemoNodes.length; j++) {
        if (i === j) continue;
        const posJ = meshes[j].position;
        const dir = new THREE.Vector3().subVectors(posI, posJ);
        const dist = dir.length();
        if (dist < 0.1) continue;

        // Repel force inversely proportional to distance
        dir.normalize();
        force.addScaledVector(dir, 0.02 / (dist * dist));
      }

      // Add attraction to center so nodes don't drift away
      const centerDir = new THREE.Vector3().set(0, 0, 0).sub(posI);
      force.addScaledVector(centerDir, 0.005);

      posI.add(force);
    }

    // 2. Attraction along links (springs)
    for (const link of DemoLinks) {
      const posSrc = meshes[link.source].position;
      const posTgt = meshes[link.target].position;
      const dir = new THREE.Vector3().subVectors(posTgt, posSrc);
      const dist = dir.length();

      const targetLen = 2.0;
      const springK = 0.01;
      const diff = dist - targetLen;

      dir.normalize();
      posSrc.addScaledVector(dir, diff * springK);
      posTgt.addScaledVector(dir, -diff * springK);
    }
  });

  // Calculate links render geometry
  const linkPoints = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    // Just a placeholder, we will read positions dynamically in useFrame
    for (let i = 0; i < DemoLinks.length; i++) {
      pts.push(new THREE.Vector3(), new THREE.Vector3());
    }
    return pts;
  }, []);

  const linksRef = useRef<THREE.LineSegments>(null);

  useFrame(() => {
    if (!linksRef.current || !nodesRef.current) return;
    const meshes = nodesRef.current.children;
    const positionsAttr = linksRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const array = positionsAttr.array as Float32Array;

    DemoLinks.forEach((link, idx) => {
      const posSrc = meshes[link.source].position;
      const posTgt = meshes[link.target].position;

      array[idx * 6] = posSrc.x;
      array[idx * 6 + 1] = posSrc.y;
      array[idx * 6 + 2] = posSrc.z;

      array[idx * 6 + 3] = posTgt.x;
      array[idx * 6 + 4] = posTgt.y;
      array[idx * 6 + 5] = posTgt.z;
    });

    positionsAttr.needsUpdate = true;
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      <pointLight position={[10, 10, 10]} intensity={1.2} />

      {/* Nodes */}
      <group ref={nodesRef}>
        {DemoNodes.map((node, idx) => (
          <mesh
            key={node.id}
            position={initialPositions[idx]}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredId(node.id);
            }}
            onPointerOut={() => setHoveredId(null)}
            onClick={() => onNodeSelect(node)}
            scale={hoveredId === node.id ? 1.4 : 1}
          >
            <sphereGeometry args={[0.26, 16, 16]} />
            <meshStandardMaterial
              color={ModalityColors[node.modality]}
              roughness={0.1}
              metalness={0.2}
              emissive={hoveredId === node.id ? ModalityColors[node.modality] : '#000000'}
              emissiveIntensity={hoveredId === node.id ? 0.3 : 0}
            />
          </mesh>
        ))}
      </group>

      {/* Connections (Links) */}
      <lineSegments ref={linksRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[new Float32Array(DemoLinks.length * 6), 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial color="#98FB98" opacity={0.4} transparent linewidth={1.5} />
      </lineSegments>

      <OrbitControls enableZoom={true} enablePan={true} />
    </>
  );
}

export default function MemoryGraphScene({ onNodeSelect }: { onNodeSelect: (node: typeof DemoNodes[0] | null) => void }) {
  return (
    <div className="w-full h-full min-h-[450px]">
      <Canvas camera={{ position: [0, 0, 7], fov: 60 }}>
        <GraphContent onNodeSelect={onNodeSelect} />
      </Canvas>
    </div>
  );
}
export { DemoNodes };
