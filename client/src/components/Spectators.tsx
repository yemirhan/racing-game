import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const SPECTATOR_COUNT = 150;
const dummy = new THREE.Object3D();

export default React.memo(function Spectators() {
  const headRef = useRef<THREE.InstancedMesh>(null);
  const bodyRef = useRef<THREE.InstancedMesh>(null);

  const spectators = useMemo(() => {
    const specs: Array<{ x: number; y: number; z: number; phase: number; speed: number; color: THREE.Color; bigWave: boolean }> = [];
    const colors = ['#ff6666', '#6666ff', '#66ff66', '#ffff66', '#ff66ff', '#66ffff', '#ffffff', '#ffaa66'];

    // Place spectators in grandstand areas
    for (let i = 0; i < SPECTATOR_COUNT; i++) {
      const side = i < SPECTATOR_COUNT / 2 ? -1 : 1;
      const row = Math.floor((i % (SPECTATOR_COUNT / 2)) / 20);
      const col = (i % 20) - 10;
      specs.push({
        x: side * 18 + (side > 0 ? -row * 0.8 : row * 0.8),
        y: row * 1.2 + 1.2,
        z: -80 + col * 0.9,
        phase: Math.random() * Math.PI * 2,
        speed: 1.5 + Math.random() * 2,
        color: new THREE.Color(colors[Math.floor(Math.random() * colors.length)]),
        bigWave: i % 3 === 0,
      });
    }
    return specs;
  }, []);

  useFrame((state) => {
    if (!headRef.current || !bodyRef.current) return;
    const time = state.clock.elapsedTime;

    for (let i = 0; i < spectators.length; i++) {
      const s = spectators[i];
      const waveAmount = s.bigWave ? 0.5 : 0.3;
      const wave = Math.sin(time * s.speed + s.phase) * waveAmount;

      // Head
      dummy.position.set(s.x, s.y + 0.55 + wave, s.z);
      dummy.scale.setScalar(0.3);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      headRef.current.setMatrixAt(i, dummy.matrix);
      headRef.current.setColorAt(i, s.color);

      // Body (tapered cylinder below head)
      dummy.position.set(s.x, s.y - 0.1 + wave * 0.5, s.z);
      dummy.scale.set(0.25, 0.4, 0.25);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bodyRef.current.setMatrixAt(i, dummy.matrix);
      bodyRef.current.setColorAt(i, s.color);
    }
    headRef.current.instanceMatrix.needsUpdate = true;
    if (headRef.current.instanceColor) headRef.current.instanceColor.needsUpdate = true;
    bodyRef.current.instanceMatrix.needsUpdate = true;
    if (bodyRef.current.instanceColor) bodyRef.current.instanceColor.needsUpdate = true;
  });

  return (
    <>
      {/* Heads */}
      <instancedMesh ref={headRef} args={[undefined, undefined, SPECTATOR_COUNT]}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshStandardMaterial />
      </instancedMesh>
      {/* Bodies */}
      <instancedMesh ref={bodyRef} args={[undefined, undefined, SPECTATOR_COUNT]}>
        <cylinderGeometry args={[0.6, 1.0, 2, 6]} />
        <meshStandardMaterial />
      </instancedMesh>
    </>
  );
});
