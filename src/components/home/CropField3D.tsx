import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function CropFieldMesh() {
  const groupRef = useRef<THREE.Group>(null);

  const stalks = useMemo(() => {
    const items: Array<{ x: number; z: number; h: number; phase: number; color: string }> = [];
    for (let row = -4; row <= 4; row++) {
      for (let col = -5; col <= 5; col++) {
        items.push({
          x: col * 0.65 + (row % 2) * 0.15,
          z: row * 0.65,
          h: 0.55 + ((Math.abs(row * 7 + col * 3) % 5) * 0.08),
          phase: row * 0.4 + col * 0.3,
          color: (row + col) % 3 === 0 ? '#F9A825' : '#22C55E',
        });
      }
    }
    return items;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.18) * 0.12;
      groupRef.current.children.forEach((child, idx) => {
        if (idx > 0 && idx <= stalks.length) {
          const s = stalks[idx - 1];
          child.rotation.z = Math.sin(t * 1.4 + s.phase) * 0.08;
        }
      });
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.4, 0]}>
      {/* Soil Base */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[10, 8]} />
        <meshStandardMaterial color="#5D4037" roughness={0.95} />
      </mesh>

      {/* Crop Stalks */}
      {stalks.map((s, idx) => (
        <group key={idx} position={[s.x, 0, s.z]}>
          <mesh position={[0, s.h / 2, 0]}>
            <cylinderGeometry args={[0.025, 0.04, s.h, 6]} />
            <meshStandardMaterial color="#15803D" roughness={0.8} />
          </mesh>
          <mesh position={[0, s.h + 0.06, 0]}>
            <coneGeometry args={[0.08, 0.2, 6]} />
            <meshStandardMaterial color={s.color} roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export default function CropField3D() {
  return (
    <div
      className="h-64 w-full overflow-hidden rounded-3xl border border-emerald-200 bg-gradient-to-b from-amber-50 to-emerald-100 shadow-inner sm:h-80"
      aria-label="Interactive 3D crop field"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 2.6, 5.2], fov: 42 }}
        gl={{ antialias: true, powerPreference: 'low-power' }}
      >
        <ambientLight intensity={0.75} />
        <directionalLight position={[4, 6, 3]} intensity={1.1} color="#FFF8E1" />
        <CropFieldMesh />
      </Canvas>
    </div>
  );
}
