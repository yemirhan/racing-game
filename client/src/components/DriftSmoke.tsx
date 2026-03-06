import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PlayerState } from '@shared/types';

interface DriftSmokeProps {
  players: PlayerState[];
  localPlayerId: number | null;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  alpha: number;
  scale: number;
  age: number;
  lifetime: number;
}

const PARTICLE_COUNT = 150;
const PARTICLE_LIFETIME = 0.7;

// Warm-to-cool color gradient
const colorWarm = new THREE.Color('#bbaa88');
const colorCool = new THREE.Color('#778899');

function DriftSmoke({ players, localPlayerId }: DriftSmokeProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const poolIndex = useRef(0);

  const particles = useRef<Particle[]>(
    Array.from({ length: PARTICLE_COUNT }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      alpha: 0,
      scale: 0,
      age: 0,
      lifetime: PARTICLE_LIFETIME,
    })),
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  // Rear wheel offsets from car center (local space)
  const wheelOffsets = useMemo(
    () => [
      { x: -0.55, z: -0.6 },
      { x: 0.55, z: -0.6 },
    ],
    [],
  );

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    // Emit particles for drifting players
    for (const player of players) {
      if (!player.car.drifting) continue;

      const cosR = Math.cos(player.car.rotationY);
      const sinR = Math.sin(player.car.rotationY);

      for (const offset of wheelOffsets) {
        const worldX = player.car.x + offset.x * cosR + offset.z * sinR;
        const worldZ = player.car.z - offset.x * sinR + offset.z * cosR;

        const p = particles.current[poolIndex.current];
        p.active = true;
        p.x = worldX;
        p.y = 0.1;
        p.z = worldZ;
        p.vx = (Math.random() - 0.5) * 0.5;
        p.vy = 0.5 + Math.random() * 0.3;
        p.vz = (Math.random() - 0.5) * 0.5;
        p.alpha = 0.5;
        p.scale = 0.2 + Math.random() * 0.3;
        p.age = 0;
        p.lifetime = PARTICLE_LIFETIME;

        poolIndex.current = (poolIndex.current + 1) % PARTICLE_COUNT;
      }
    }

    // Update all particles
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles.current[i];

      if (p.active) {
        p.age += delta;
        if (p.age >= p.lifetime) {
          p.active = false;
        } else {
          const t = p.age / p.lifetime;
          p.x += p.vx * delta;
          p.y += p.vy * delta;
          p.z += p.vz * delta;
          p.alpha = 0.5 * (1 - t);
          p.scale = p.scale + t * 0.4;
        }
      }

      if (p.active) {
        const t = p.age / p.lifetime;
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(p.scale);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        // Warm-to-cool color gradient as smoke ages
        tempColor.copy(colorWarm).lerp(colorCool, t);
        mesh.setColorAt(i, tempColor);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, PARTICLE_COUNT]} frustumCulled={false}>
      <circleGeometry args={[0.5, 12]} />
      <meshBasicMaterial transparent opacity={0.4} color="#aaaaaa" depthWrite={false} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

export default React.memo(DriftSmoke);
