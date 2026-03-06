import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PlayerState } from '@shared/types';
import { lerp, lerpAngle } from '../utils/interpolation';

interface CarProps {
  player: PlayerState;
  isLocal: boolean;
}

export default function Car({ player, isLocal }: CarProps) {
  const groupRef = useRef<THREE.Group>(null);
  const targetPos = useRef({ x: player.car.x, y: player.car.y, z: player.car.z });
  const targetRot = useRef(player.car.rotationY);
  const currentPos = useRef({ x: player.car.x, y: player.car.y, z: player.car.z });
  const currentRot = useRef(player.car.rotationY);

  // Update targets when server state changes
  targetPos.current = { x: player.car.x, y: player.car.y, z: player.car.z };
  targetRot.current = player.car.rotationY;

  useFrame((_, delta) => {
    if (!groupRef.current) return;

    // Interpolate position and rotation smoothly
    const lerpFactor = Math.min(1, delta * 15);
    currentPos.current.x = lerp(currentPos.current.x, targetPos.current.x, lerpFactor);
    currentPos.current.y = lerp(currentPos.current.y, targetPos.current.y, lerpFactor);
    currentPos.current.z = lerp(currentPos.current.z, targetPos.current.z, lerpFactor);
    currentRot.current = lerpAngle(currentRot.current, targetRot.current, lerpFactor);

    groupRef.current.position.set(
      currentPos.current.x,
      currentPos.current.y + 0.3,
      currentPos.current.z,
    );
    groupRef.current.rotation.y = currentRot.current;

    // Spin out effect
    if (player.spinningOut) {
      groupRef.current.rotation.y += delta * 10;
    }
  });

  const color = player.color;

  // Compute a darker shade of car color for side skirts
  const darkerColor = useMemo(() => {
    const c = new THREE.Color(color);
    c.multiplyScalar(0.6);
    return '#' + c.getHexString();
  }, [color]);

  return (
    <group ref={groupRef}>
      {/* Lower body */}
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[1.1, 0.3, 2.2]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.3} />
      </mesh>

      {/* Hood (front slope) */}
      <mesh position={[0, 0.38, 0.65]} rotation-x={-0.15} castShadow>
        <boxGeometry args={[1.0, 0.15, 0.7]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.3} />
      </mesh>

      {/* Cabin */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.85, 0.3, 0.8]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.4} />
      </mesh>

      {/* Rear trunk */}
      <mesh position={[0, 0.38, -0.7]} castShadow>
        <boxGeometry args={[1.0, 0.15, 0.5]} />
        <meshStandardMaterial color={color} metalness={0.6} roughness={0.3} />
      </mesh>

      {/* Spoiler wing */}
      <mesh position={[0, 0.55, -0.95]}>
        <boxGeometry args={[1.0, 0.04, 0.3]} />
        <meshStandardMaterial color="#222222" metalness={0.7} roughness={0.3} />
      </mesh>
      {/* Spoiler supports */}
      <mesh position={[-0.35, 0.48, -0.95]}>
        <boxGeometry args={[0.05, 0.12, 0.05]} />
        <meshStandardMaterial color="#222222" />
      </mesh>
      <mesh position={[0.35, 0.48, -0.95]}>
        <boxGeometry args={[0.05, 0.12, 0.05]} />
        <meshStandardMaterial color="#222222" />
      </mesh>

      {/* Front bumper */}
      <mesh position={[0, 0.15, 1.1]}>
        <boxGeometry args={[1.1, 0.15, 0.1]} />
        <meshStandardMaterial color="#333333" />
      </mesh>

      {/* Rear bumper */}
      <mesh position={[0, 0.15, -1.1]}>
        <boxGeometry args={[1.1, 0.15, 0.1]} />
        <meshStandardMaterial color="#333333" />
      </mesh>

      {/* Side skirts */}
      <mesh position={[-0.55, 0.1, 0]}>
        <boxGeometry args={[0.06, 0.12, 2.0]} />
        <meshStandardMaterial color={darkerColor} />
      </mesh>
      <mesh position={[0.55, 0.1, 0]}>
        <boxGeometry args={[0.06, 0.12, 2.0]} />
        <meshStandardMaterial color={darkerColor} />
      </mesh>

      {/* Wheels with hub caps */}
      {[[-0.55, 0.1, 0.6], [0.55, 0.1, 0.6], [-0.55, 0.1, -0.6], [0.55, 0.1, -0.6]].map((pos, i) => (
        <group key={i} position={pos as [number, number, number]}>
          {/* Tire */}
          <mesh rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.2, 0.2, 0.18, 8]} />
            <meshStandardMaterial color="#1a1a1a" roughness={0.9} />
          </mesh>
          {/* Hub cap */}
          <mesh rotation-z={Math.PI / 2} position-x={pos[0] > 0 ? 0.01 : -0.01}>
            <cylinderGeometry args={[0.12, 0.12, 0.19, 6]} />
            <meshStandardMaterial color="#aaaaaa" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Front windshield */}
      <mesh position={[0, 0.6, 0.4]} rotation-x={-0.3}>
        <planeGeometry args={[0.75, 0.3]} />
        <meshStandardMaterial color="#88ccff" metalness={0.8} roughness={0.1} transparent opacity={0.6} side={THREE.DoubleSide} />
      </mesh>

      {/* Rear window */}
      <mesh position={[0, 0.6, -0.4]} rotation-x={0.3} rotation-y={Math.PI}>
        <planeGeometry args={[0.75, 0.25]} />
        <meshStandardMaterial color="#88ccff" metalness={0.8} roughness={0.1} transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>

      {/* Headlights with glow */}
      {[[-0.35, 0.25, 1.12], [0.35, 0.25, 1.12]].map((pos, i) => (
        <group key={`hl-${i}`} position={pos as [number, number, number]}>
          {/* Housing */}
          <mesh>
            <boxGeometry args={[0.2, 0.12, 0.04]} />
            <meshStandardMaterial color="#333333" />
          </mesh>
          {/* Emissive circle */}
          <mesh position-z={0.03}>
            <circleGeometry args={[0.08, 8]} />
            <meshStandardMaterial color="#ffff88" emissive="#ffff44" emissiveIntensity={1.0} />
          </mesh>
          {/* Forward glow cone */}
          <mesh position-z={0.4} rotation-x={Math.PI / 2}>
            <coneGeometry args={[0.25, 0.8, 8]} />
            <meshBasicMaterial color="#ffff88" transparent opacity={0.06} />
          </mesh>
        </group>
      ))}

      {/* Tail lights */}
      <mesh position={[-0.35, 0.25, -1.12]} rotation-y={Math.PI}>
        <circleGeometry args={[0.08, 8]} />
        <meshStandardMaterial color="#ff2222" emissive="#ff0000" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0.35, 0.25, -1.12]} rotation-y={Math.PI}>
        <circleGeometry args={[0.08, 8]} />
        <meshStandardMaterial color="#ff2222" emissive="#ff0000" emissiveIntensity={0.8} />
      </mesh>

      {/* Underbody glow */}
      <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1.0, 2.0]} />
        <meshBasicMaterial color={color} transparent opacity={0.15} depthWrite={false} />
      </mesh>

      {/* Multi-layer boost flame */}
      {player.boosting && (
        <group position={[0, 0.2, -1.3]}>
          {/* Outer flame (red, transparent) */}
          <mesh>
            <coneGeometry args={[0.4, 1.8, 6]} />
            <meshBasicMaterial color="#ff2200" transparent opacity={0.4} />
          </mesh>
          {/* Middle flame (orange) */}
          <mesh position-z={0.1}>
            <coneGeometry args={[0.25, 1.4, 6]} />
            <meshBasicMaterial color="#ff8800" transparent opacity={0.7} />
          </mesh>
          {/* Inner flame (bright yellow) */}
          <mesh position-z={0.2}>
            <coneGeometry args={[0.12, 1.0, 6]} />
            <meshBasicMaterial color="#ffff44" transparent opacity={0.9} />
          </mesh>
          {/* Dynamic glow light */}
          <pointLight color="#ff6600" intensity={3} distance={8} />
        </group>
      )}

      {/* Enhanced shield */}
      {player.shielded && (
        <group>
          {/* Inner transparent solid sphere */}
          <mesh>
            <sphereGeometry args={[1.5, 16, 16]} />
            <meshStandardMaterial color="#4488ff" transparent opacity={0.1} emissive="#4488ff" emissiveIntensity={0.3} />
          </mesh>
          {/* Outer wireframe sphere */}
          <mesh>
            <sphereGeometry args={[1.6, 12, 12]} />
            <meshStandardMaterial color="#4488ff" transparent opacity={0.2} emissive="#4488ff" emissiveIntensity={0.5} wireframe />
          </mesh>
        </group>
      )}

      {/* Ground shadow */}
      <mesh position={[0, -0.28 - player.car.y, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[
          1.8 * (1 - Math.min(player.car.y / 5, 0.5)),
          2.5 * (1 - Math.min(player.car.y / 5, 0.5))
        ]} />
        <meshBasicMaterial
          color="#000000"
          transparent
          opacity={Math.max(0, 0.4 - player.car.y * 0.08)}
          depthWrite={false}
        />
      </mesh>

      {/* Player name label */}
      {!isLocal && (
        <sprite position={[0, 1.5, 0]} scale={[2, 0.5, 1]}>
          <spriteMaterial color={color} />
        </sprite>
      )}
    </group>
  );
}
