import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface SparkEffectProps {
  sparks: Array<{ x: number; z: number; time: number }>;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  lifetime: number;
}

const PARTICLE_COUNT = 100;
const BURST_COUNT = 35;
const PARTICLE_LIFETIME = 0.3;

const colorWhite = new THREE.Color('#ffffff');
const colorYellow = new THREE.Color('#ffff00');
const colorOrange = new THREE.Color('#ff6600');

function SparkEffect({ sparks }: SparkEffectProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const poolIndex = useRef(0);
  const lastSparkTime = useRef<number>(0);

  const particles = useRef<Particle[]>(
    Array.from({ length: PARTICLE_COUNT }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      lifetime: PARTICLE_LIFETIME,
    })),
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    // Check for new sparks
    for (const spark of sparks) {
      if (spark.time > lastSparkTime.current) {
        lastSparkTime.current = spark.time;

        // Burst particles from spark position
        for (let b = 0; b < BURST_COUNT; b++) {
          const p = particles.current[poolIndex.current];
          p.active = true;
          p.x = spark.x;
          p.y = 0.3;
          p.z = spark.z;

          const angle = Math.random() * Math.PI * 2;
          const speed = 3 + Math.random() * 7;
          p.vx = Math.cos(angle) * speed;
          p.vy = 2 + Math.random() * 4;
          p.vz = Math.sin(angle) * speed;
          p.age = 0;
          p.lifetime = PARTICLE_LIFETIME * (0.5 + Math.random() * 0.5);

          poolIndex.current = (poolIndex.current + 1) % PARTICLE_COUNT;
        }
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
          p.x += p.vx * delta;
          p.y += p.vy * delta;
          p.z += p.vz * delta;
          p.vy -= 9.8 * delta; // gravity
        }
      }

      if (p.active) {
        const t = p.age / p.lifetime;
        const scale = 0.08 * (1 - t);

        dummy.position.set(p.x, p.y, p.z);
        // Elongated box oriented toward velocity for streak effect
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
        if (speed > 0.1) {
          dummy.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
        }
        dummy.scale.set(scale, scale, scale * 3);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        // White -> yellow -> orange color gradient
        if (t < 0.5) {
          tempColor.copy(colorWhite).lerp(colorYellow, t * 2);
        } else {
          tempColor.copy(colorYellow).lerp(colorOrange, (t - 0.5) * 2);
        }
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
      <boxGeometry args={[0.3, 0.3, 1.0]} />
      <meshBasicMaterial color="#ffcc00" toneMapped={false} />
    </instancedMesh>
  );
}

export default React.memo(SparkEffect);
