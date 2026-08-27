'use client';

import React, { useRef, useMemo, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Point, Points } from '@react-three/drei';
import * as THREE from 'three';

// ─── Orbiting Nodes Component ───────────────────────────────────────────────
function OrbitingNodes({
  onHover,
  hoveredId,
}: {
  onHover: (id: number | null) => void;
  hoveredId: number | null;
}) {
  const nodesRef = useRef<THREE.Group>(null);
  
  // 12 nodes: 3 per modality (0: text, 1: visual, 2: video, 3: voice)
  const nodeData = useMemo(() => {
    const modalities = [
      { name: 'TEXT', color: '#90EE90' },
      { name: 'VISUAL', color: '#00FF7F' },
      { name: 'VIDEO', color: '#98FB98' },
      { name: 'VOICE', color: '#FFFFFF' },
    ];
    
    return Array.from({ length: 12 }, (_, i) => {
      const mod = modalities[i % 4];
      return {
        id: i,
        modality: mod.name,
        color: mod.color,
        // Elliptical path settings
        a: 4.5 + (i * 0.2), // semi-major axis
        b: 3.5 + (i * 0.15), // semi-minor axis
        speed: 0.2 + (i * 0.05),
        tiltX: (i * Math.PI) / 6,
        tiltY: (i * Math.PI) / 8,
      };
    });
  }, []);

  useFrame(({ clock }) => {
    if (!nodesRef.current) return;
    const t = clock.getElapsedTime();
    
    nodesRef.current.children.forEach((mesh, index) => {
      const data = nodeData[index];
      const angle = t * data.speed;
      
      // Calculate 2D ellipse coordinates
      let x = data.a * Math.cos(angle);
      let z = data.b * Math.sin(angle);
      let y = 0;
      
      // Apply tilt rotations to coordinate systems
      const temp = new THREE.Vector3(x, y, z);
      temp.applyAxisAngle(new THREE.Vector3(1, 0, 0), data.tiltX);
      temp.applyAxisAngle(new THREE.Vector3(0, 1, 0), data.tiltY);
      
      mesh.position.copy(temp);
    });
  });

  return (
    <group ref={nodesRef}>
      {nodeData.map((node) => (
        <mesh
          key={node.id}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(node.id);
          }}
          onPointerOut={() => onHover(null)}
          scale={hoveredId === node.id ? 1.5 : 1}
        >
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshBasicMaterial color={node.color} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Connection Lines Component ─────────────────────────────────────────────
function Connections({ hoveredId }: { hoveredId: number | null }) {
  const lineRef = useRef<THREE.LineSegments>(null);
  
  useFrame(({ clock }) => {
    if (!lineRef.current) return;
    const material = lineRef.current.material as THREE.LineBasicMaterial;
    // Pulse opacity via sine wave
    material.opacity = 0.2 + Math.abs(Math.sin(clock.getElapsedTime() * 1.5)) * 0.2;
  });

  // Calculate coordinates matching node elliptical paths
  const [positions] = useMemo(() => {
    const points: number[] = [];
    const modalities = 12;
    // Connect each node to center [0,0,0]
    for (let i = 0; i < modalities; i++) {
      points.push(0, 0, 0, 0, 0, 0); // Placeholder positions; will update dynamically
    }
    return [new Float32Array(points)];
  }, []);

  return (
    <lineSegments ref={lineRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <lineBasicMaterial color="#98FB98" transparent opacity={0.3} />
    </lineSegments>
  );
}

// ─── Dynamic Particle Field ──────────────────────────────────────────────────
function ParticleField() {
  const pointsRef = useRef<THREE.Points>(null);
  const count = 1000;
  
  const [positions] = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 15;     // X
      arr[i * 3 + 1] = (Math.random() - 0.5) * 15; // Y
      arr[i * 3 + 2] = (Math.random() - 0.5) * 15; // Z
    }
    return [arr];
  }, []);

  useFrame(() => {
    if (!pointsRef.current) return;
    const positionsAttr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const array = positionsAttr.array as Float32Array;
    
    for (let i = 0; i < count; i++) {
      // Drift particles upward
      array[i * 3 + 1] += 0.01;
      // Reset if particles exit top edge
      if (array[i * 3 + 1] > 7) {
        array[i * 3 + 1] = -7;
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
      <pointsMaterial color="#90EE90" size={0.05} transparent opacity={0.6} />
    </points>
  );
}

// ─── Scene Wrapper Component ───────────────────────────────────────────────
function SceneContent() {
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const wireframeRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const elapsed = clock.getElapsedTime();
    if (coreRef.current) {
      coreRef.current.rotation.y = elapsed * 0.15;
      coreRef.current.rotation.x = elapsed * 0.08;
    }
    if (wireframeRef.current) {
      wireframeRef.current.rotation.y = -elapsed * 0.1;
      wireframeRef.current.rotation.z = elapsed * 0.05;
    }
  });

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[10, 10, 5]} intensity={1.5} color="#F0FFF4" />
      <pointLight position={[0, 0, 0]} intensity={2} color="#90EE90" distance={10} />

      {/* Breathing Central Icosahedron */}
      <mesh ref={coreRef}>
        <icosahedronGeometry args={[2.5, 1]} />
        <meshPhysicalMaterial
          color="#90EE90"
          transmission={0.5}
          roughness={0.2}
          metalness={0.1}
          clearcoat={1.0}
          transparent
          opacity={0.8}
        />
      </mesh>

      {/* Wireframe overlay */}
      <mesh ref={wireframeRef} scale={1.05}>
        <icosahedronGeometry args={[2.5, 1]} />
        <meshBasicMaterial color="#2E8B57" wireframe transparent opacity={0.15} />
      </mesh>

      <OrbitingNodes onHover={setHoveredId} hoveredId={hoveredId} />
      <Connections hoveredId={hoveredId} />
      <ParticleField />

      <OrbitControls enableDamping dampingFactor={0.05} enableZoom={false} />
    </>
  );
}

export default function LivingMemoryScene() {
  return (
    <div className="w-full h-full min-h-[500px]">
      <Canvas camera={{ position: [0, 0, 10], fov: 60 }}>
        <SceneContent />
      </Canvas>
    </div>
  );
}
