import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CAR_COLORS } from '@shared/types';

interface ConfettiProps {
  active: boolean;
  position: { x: number; z: number };
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
  colorIndex: number;
}

const PARTICLE_COUNT = 200;
const SPAWN_HEIGHT = 12;
const GRAVITY = 4;

function Confetti({ active, position }: ConfettiProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const spawned = useRef(false);

  const particles = useRef<Particle[]>(
    Array.from({ length: PARTICLE_COUNT }, () => ({
      active: false,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      rotSpeedX: 0,
      rotSpeedY: 0,
      rotSpeedZ: 0,
      colorIndex: 0,
    })),
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  const parsedColors = useMemo(
    () => CAR_COLORS.map((c) => new THREE.Color(c)),
    [],
  );

  // Spawn confetti when active becomes true
  useEffect(() => {
    if (active && !spawned.current) {
      spawned.current = true;

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const p = particles.current[i];
        p.active = true;
        p.x = position.x + (Math.random() - 0.5) * 4;
        p.y = SPAWN_HEIGHT + Math.random() * 4;
        p.z = position.z + (Math.random() - 0.5) * 4;
        p.vx = (Math.random() - 0.5) * 3;
        p.vy = Math.random() * 2;
        p.vz = (Math.random() - 0.5) * 3;
        p.rotX = Math.random() * Math.PI * 2;
        p.rotY = Math.random() * Math.PI * 2;
        p.rotZ = Math.random() * Math.PI * 2;
        p.rotSpeedX = (Math.random() - 0.5) * 8;
        p.rotSpeedY = (Math.random() - 0.5) * 8;
        p.rotSpeedZ = (Math.random() - 0.5) * 8;
        p.colorIndex = Math.floor(Math.random() * CAR_COLORS.length);
      }
    }

    if (!active) {
      spawned.current = false;
    }
  }, [active, position.x, position.z]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles.current[i];

      if (p.active) {
        p.vy -= GRAVITY * delta;
        p.x += p.vx * delta;
        p.y += p.vy * delta;
        p.z += p.vz * delta;

        // Horizontal drift
        p.vx += (Math.random() - 0.5) * delta * 2;
        p.vz += (Math.random() - 0.5) * delta * 2;

        // Rotation
        p.rotX += p.rotSpeedX * delta;
        p.rotY += p.rotSpeedY * delta;
        p.rotZ += p.rotSpeedZ * delta;

        // Deactivate when below ground
        if (p.y < -1) {
          p.active = false;
        }
      }

      if (p.active) {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
        dummy.scale.set(0.15, 0.25, 0.05);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);

        tempColor.copy(parsedColors[p.colorIndex]);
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
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial side={THREE.DoubleSide} vertexColors toneMapped={false} />
    </instancedMesh>
  );
}

export default React.memo(Confetti);
