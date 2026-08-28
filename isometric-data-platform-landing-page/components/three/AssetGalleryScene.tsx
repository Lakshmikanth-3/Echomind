'use client';

import React, { useRef, useState, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import type { AssetCard } from '@/lib/api';

const TypeColors: Record<string, string> = {
  TEXT: '#10B981',
  IMAGE: '#06B6D4',
  VOICE: '#A855F7',
  VIDEO: '#F59E0B',
};

function CardMesh({
  card,
  index,
  mouse,
}: {
  card: AssetCard;
  index: number;
  mouse: React.MutableRefObject<[number, number]>;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const position = useMemo(() => {
    const cols = 3;
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = (col - 1) * 3.2;
    const y = (1 - row) * 2.2;
    const z = (index % 2 === 0 ? 0.3 : -0.3);
    return new THREE.Vector3(x, y, z);
  }, [index]);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const floatOffset = Math.sin(clock.getElapsedTime() * 1.5 + index) * 0.08;
    meshRef.current.position.y = position.y + floatOffset;

    const mouseX = mouse.current[0] * 0.4;
    const mouseY = mouse.current[1] * 0.4;

    if (hovered) {
      meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, -mouseY * 0.25, 0.1);
      meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, mouseX * 0.25, 0.1);
      meshRef.current.scale.lerp(new THREE.Vector3(1.06, 1.06, 1.06), 0.1);
    } else {
      meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, 0, 0.1);
      meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, 0, 0.1);
      meshRef.current.scale.lerp(new THREE.Vector3(1, 1, 1), 0.1);
    }
  });

  const accentColor = TypeColors[card.type] || '#10B981';

  return (
    <mesh
      ref={meshRef}
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <boxGeometry args={[2.7, 1.7, 0.08]} />
      <meshStandardMaterial
        color={hovered ? '#1E293B' : '#0F172A'}
        roughness={0.2}
        metalness={0.5}
        emissive={accentColor}
        emissiveIntensity={hovered ? 0.25 : 0.08}
      />

      {/* HTML Overlay on Card Surface */}
      <Html
        transform
        distanceFactor={4.5}
        position={[0, 0, 0.05]}
        style={{ pointerEvents: 'none' }}
      >
        <div className="w-[260px] h-[160px] p-3 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-800 flex flex-col justify-between shadow-xl text-left select-none">
          <div className="flex justify-between items-center">
            <span
              className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase"
              style={{ backgroundColor: `${accentColor}25`, color: accentColor, border: `1px solid ${accentColor}40` }}
            >
              {card.type}
            </span>
            <span className="text-[10px] font-mono text-slate-400">{card.provider}</span>
          </div>

          {/* Preview Content */}
          {card.type === 'IMAGE' && card.url ? (
            <div className="w-full h-[85px] rounded-lg overflow-hidden border border-slate-800 my-1 bg-slate-950">
              <img src={card.url} alt="Generated Asset" className="w-full h-full object-cover" />
            </div>
          ) : card.type === 'VOICE' ? (
            <div className="w-full h-[85px] rounded-lg bg-slate-950/80 border border-slate-800 p-2 flex flex-col justify-center items-center my-1 gap-1">
              <div className="flex items-center gap-1">
                {[40, 70, 30, 90, 50, 80, 40, 60, 30].map((h, i) => (
                  <span key={i} className="w-1 rounded-full bg-purple-400" style={{ height: `${h}%` }} />
                ))}
              </div>
              <span className="text-[10px] text-purple-300 font-mono">Edge TTS ({card.ratioOrDuration})</span>
            </div>
          ) : (
            <div className="w-full h-[85px] rounded-lg bg-slate-950/60 border border-slate-800/80 p-2 my-1 overflow-hidden">
              <p className="text-[10px] text-slate-300 line-clamp-3 leading-snug">
                Repurposed brand draft with memory citations...
              </p>
            </div>
          )}

          <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1 border-t border-slate-800/80 font-mono">
            <span>Cost: {card.cost}</span>
            <span>{card.ratioOrDuration}</span>
          </div>
        </div>
      </Html>
    </mesh>
  );
}

function GalleryContent({ cards }: { cards: AssetCard[] }) {
  const mouse = useRef<[number, number]>([0, 0]);
  const { size } = useThree();

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouse.current = [
        (e.clientX / size.width) * 2 - 1,
        -(e.clientY / size.height) * 2 + 1,
      ];
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [size]);

  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[0, 10, 10]} intensity={1.5} />
      <pointLight position={[0, -5, 5]} intensity={1} color="#06B6D4" />

      {cards.slice(0, 6).map((card, idx) => (
        <CardMesh key={card.id} card={card} index={idx} mouse={mouse} />
      ))}

      <OrbitControls enableZoom={false} enablePan={false} />
    </>
  );
}

export default function AssetGalleryScene({ cards }: { cards: AssetCard[] }) {
  return (
    <div className="w-full h-full min-h-[480px] rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-2xl relative">
      <Canvas camera={{ position: [0, 0, 6.8], fov: 55 }}>
        <GalleryContent cards={cards} />
      </Canvas>
    </div>
  );
}
