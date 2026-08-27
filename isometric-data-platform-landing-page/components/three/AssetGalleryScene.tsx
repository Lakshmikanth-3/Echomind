'use client';

import React, { useRef, useState, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

const AssetCards = [
  { id: 0, type: 'TEXT', provider: 'Minds AI', cost: '0.00 MATIC', ratio: 'N/A', color: '#90EE90' },
  { id: 1, type: 'IMAGE', provider: 'OpenRouter', cost: '0.03 MATIC', ratio: '16:9', color: '#00FF7F' },
  { id: 2, type: 'VOICE', provider: 'ElevenLabs', cost: '0.005 MATIC', ratio: 'N/A', color: '#FFFFFF' },
  { id: 3, type: 'VIDEO', provider: 'FFmpeg', cost: '0.01 MATIC', ratio: '9:16', color: '#98FB98' },
  { id: 4, type: 'IMAGE', provider: 'OpenRouter', cost: '0.03 MATIC', ratio: '1:1', color: '#2E8B57' },
  { id: 5, type: 'TEXT', provider: 'Minds AI', cost: '0.00 MATIC', ratio: 'N/A', color: '#F0FFF4' },
];

function CardMesh({
  card,
  index,
  mouse,
}: {
  card: typeof AssetCards[0];
  index: number;
  mouse: React.MutableRefObject<[number, number]>;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [flipped, setFlipped] = useState(false);

  // Position calculation
  const position = useMemo(() => {
    const x = ((index % 3) - 1) * 3;
    const y = (index < 3 ? 1 : -1) * 1.8;
    const z = (index % 2 === 0 ? 0.5 : -0.5);
    return new THREE.Vector3(x, y, z);
  }, [index]);

  // Handle rotation/tilting and flipping animation in useFrame
  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    
    // 1. Slow idle float
    const floatOffset = Math.sin(clock.getElapsedTime() + index) * 0.1;
    meshRef.current.position.y = position.y + floatOffset;

    // 2. Parallax drift based on mouse coordinate pointer
    const mouseX = mouse.current[0] * 0.5;
    const mouseY = mouse.current[1] * 0.5;
    meshRef.current.position.x = THREE.MathUtils.lerp(meshRef.current.position.x, position.x - mouseX, 0.05);

    // 3. Flipped state interpolation
    const targetYRotation = flipped ? Math.PI : 0;
    meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, targetYRotation, 0.1);

    // 4. Hover tilt
    if (hovered && !flipped) {
      meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, -mouseY * 0.3, 0.1);
      meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, mouseX * 0.3, 0.1);
    } else if (!flipped) {
      meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, 0, 0.1);
      meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, 0, 0.1);
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        e.stopPropagation();
        setFlipped(!flipped);
      }}
    >
      <boxGeometry args={[2.2, 1.4, 0.08]} />
      {/* Box material - front shows solid color, back shows dark green */}
      <meshStandardMaterial
        color={hovered ? '#00FF7F' : card.color}
        roughness={0.1}
        metalness={0.3}
      />
    </mesh>
  );
}

function GalleryContent() {
  const mouse = useRef<[number, number]>([0, 0]);
  const { size } = useThree();

  // Track cursor position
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
      <ambientLight intensity={0.6} />
      <directionalLight position={[0, 10, 10]} intensity={1.5} />
      <pointLight position={[0, -5, 5]} intensity={1} color="#90EE90" />

      {AssetCards.map((card, idx) => (
        <CardMesh key={card.id} card={card} index={idx} mouse={mouse} />
      ))}

      <OrbitControls enableZoom={false} enablePan={false} />
    </>
  );
}

export default function AssetGalleryScene() {
  return (
    <div className="w-full h-full min-h-[450px]">
      <Canvas camera={{ position: [0, 0, 6.5], fov: 60 }}>
        <GalleryContent />
      </Canvas>
    </div>
  );
}
