import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PowerUpState, MissileState, OilSlickState } from '@shared/types';
import { PowerUpType } from '@shared/types';

const POWERUP_COLORS: Record<number, string> = {
  [PowerUpType.BOOST]: '#f59e0b',
  [PowerUpType.MISSILE]: '#ef4444',
  [PowerUpType.SHIELD]: '#3b82f6',
  [PowerUpType.OIL_SLICK]: '#8b5cf6',
  [PowerUpType.LIGHTNING]: '#facc15',
  [PowerUpType.SWAP]: '#a855f7',
};

export function PowerUpBox({ powerUp }: { powerUp: PowerUpState }) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!groupRef.current || !powerUp.active) return;
    groupRef.current.rotation.y = state.clock.elapsedTime * 2;
    groupRef.current.position.y = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.3;

    // Pulsing base ring
    if (ringRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 4) * 0.15;
      ringRef.current.scale.set(pulse, pulse, pulse);
    }
  });

  if (!powerUp.active) return null;

  const color = POWERUP_COLORS[powerUp.type] || '#ffffff';

  return (
    <group position={[powerUp.x, 0, powerUp.z]}>
      {/* Rotating box group */}
      <group ref={groupRef} position-y={1}>
        {/* Main box */}
        <mesh>
          <boxGeometry args={[0.8, 0.8, 0.8]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.5}
            metalness={0.7}
            roughness={0.2}
          />
        </mesh>
        {/* Inner glow box (slightly larger, transparent) */}
        <mesh>
          <boxGeometry args={[0.95, 0.95, 0.95]} />
          <meshBasicMaterial color={color} transparent opacity={0.15} />
        </mesh>
      </group>

      {/* Base ring */}
      <mesh ref={ringRef} position-y={0.05} rotation-x={-Math.PI / 2}>
        <torusGeometry args={[0.6, 0.05, 8, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>

      {/* Vertical light beam */}
      <mesh position-y={2.5}>
        <cylinderGeometry args={[0.15, 0.15, 5, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.06} />
      </mesh>
    </group>
  );
}

export function Missile({ missile }: { missile: MissileState }) {
  return (
    <group position={[missile.x, 0.5, missile.z]} rotation-y={missile.rotationY}>
      {/* Cylinder body */}
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.12, 0.12, 0.6, 8]} />
        <meshStandardMaterial color="#cc4444" metalness={0.6} roughness={0.3} />
      </mesh>

      {/* Cone nose */}
      <mesh position-z={0.45} rotation-x={Math.PI / 2}>
        <coneGeometry args={[0.12, 0.3, 8]} />
        <meshStandardMaterial color="#ff4444" emissive="#ff0000" emissiveIntensity={0.5} />
      </mesh>

      {/* 4 box fins */}
      {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((rot, i) => (
        <mesh key={i} position-z={-0.25} rotation-z={rot}>
          <boxGeometry args={[0.02, 0.18, 0.2]} />
          <meshStandardMaterial color="#882222" />
        </mesh>
      ))}

      {/* Cone exhaust flame */}
      <mesh position-z={-0.5} rotation-x={-Math.PI / 2}>
        <coneGeometry args={[0.1, 0.4, 6]} />
        <meshBasicMaterial color="#ff8800" transparent opacity={0.7} />
      </mesh>

      {/* Glow trail light */}
      <pointLight position-z={-0.5} color="#ff4400" intensity={2} distance={5} />
    </group>
  );
}

export function OilSlick({ slick }: { slick: OilSlickState }) {
  return (
    <group position={[slick.x, 0.05, slick.z]}>
      {/* Base dark circle */}
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.2, 12]} />
        <meshStandardMaterial color="#1a1a2e" metalness={0.9} roughness={0.1} transparent opacity={0.8} />
      </mesh>

      {/* Rainbow sheen overlay 1 */}
      <mesh position-y={0.005} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.0, 12]} />
        <meshBasicMaterial color="#8844aa" transparent opacity={0.15} depthWrite={false} />
      </mesh>

      {/* Rainbow sheen overlay 2 */}
      <mesh position={[0.2, 0.01, 0.1]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.8, 12]} />
        <meshBasicMaterial color="#44aa88" transparent opacity={0.12} depthWrite={false} />
      </mesh>
    </group>
  );
}
