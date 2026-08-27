'use client';

import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

function TunnelContent() {
  const tunnelRef = useRef<THREE.Group>(null);
  const ringCount = 5;

  const checkpoints = useMemo(() => [
    { label: 'INGEST', z: 4 },
    { label: 'UNDERSTAND', z: 1 },
    { label: 'REMEMBER', z: -2 },
    { label: 'GENERATE', z: -5 },
    { label: 'PUBLISH', z: -8 },
  ], []);

  useFrame(({ clock }) => {
    if (!tunnelRef.current) return;
    const t = clock.getElapsedTime();
    
    // Rotate the tunnel cylinder structure slowly
    tunnelRef.current.rotation.z = t * 0.1;
  });

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[0, 5, 10]} intensity={1} />
      <pointLight position={[0, 0, 0]} intensity={1.5} color="#00FF7F" distance={15} />

      {/* Wireframe Cylinder Tunnel */}
      <group ref={tunnelRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[4, 4, 25, 16, 12, true]} />
          <meshBasicMaterial color="#98FB98" wireframe transparent opacity={0.25} />
        </mesh>

        {/* Diagonal wire structures */}
        <mesh rotation={[Math.PI / 2, 0, Math.PI / 4]}>
          <cylinderGeometry args={[4.1, 4.1, 25, 8, 4, true]} />
          <meshBasicMaterial color="#2E8B57" wireframe transparent opacity={0.1} />
        </mesh>
      </group>

      {/* Checkpoint Rings and HTML Overlay coordinates */}
      {checkpoints.map((cp, idx) => (
        <group key={idx} position={[0, 0, cp.z]}>
          {/* Torus Ring */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[3.8, 0.08, 8, 24]} />
            <meshBasicMaterial color={idx % 2 === 0 ? '#00FF7F' : '#90EE90'} />
          </mesh>

          {/* Point light in each ring */}
          <pointLight intensity={0.5} color="#90EE90" distance={5} />
        </group>
      ))}

      {/* Ambient particles flowing backward through the tunnel */}
      <TunnelParticles />
    </>
  );
}

function TunnelParticles() {
  const pointsRef = useRef<THREE.Points>(null);
  const count = 300;

  const [positions] = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // Randomly disperse in a cylinder shape
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 3.5;
      arr[i * 3] = radius * Math.cos(angle);
      arr[i * 3 + 1] = radius * Math.sin(angle);
      arr[i * 3 + 2] = (Math.random() - 0.5) * 20; // Z position spread
    }
    return [arr];
  }, []);

  useFrame(() => {
    if (!pointsRef.current) return;
    const positionsAttr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const array = positionsAttr.array as Float32Array;

    for (let i = 0; i < count; i++) {
      // Move particles backward along Z axis
      array[i * 3 + 2] += 0.08;
      // Reset if particles flow out of bounds
      if (array[i * 3 + 2] > 10) {
        array[i * 3 + 2] = -10;
      }
    }
    positionsAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial color="#00FF7F" size={0.06} transparent opacity={0.5} />
    </points>
  );
}

export default function PipelineTunnelScene() {
  return (
    <div className="relative w-full h-[500px]">
      <Canvas camera={{ position: [0, 0, 8], fov: 60 }}>
        <TunnelContent />
        <OrbitControls enableZoom={false} enablePan={false} />
      </Canvas>
    </div>
  );
}
