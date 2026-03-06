import React, { useMemo } from 'react';
import { useGameStore } from '../hooks/useGameState';

const DEFAULT_TRACK_POINTS = [
  { x: 0, z: -80 }, { x: 0, z: -45 }, { x: 0, z: -10 },
  { x: 25, z: 20 }, { x: 65, z: 40 }, { x: 105, z: 40 },
  { x: 135, z: 25 }, { x: 155, z: 0 },
  { x: 160, z: -35 }, { x: 150, z: -65 },
  { x: 120, z: -85 }, { x: 95, z: -75 }, { x: 72, z: -92 },
  { x: 50, z: -110 }, { x: 25, z: -108 },
  { x: 8, z: -102 }, { x: 0, z: -97 },
];

const SIZE = 180;
const PADDING = 15;

export default function Minimap() {
  const { players, localPlayerId } = useGameStore();
  const activeTrack = useGameStore(s => s.activeTrack);

  const trackPoints = activeTrack?.points ?? DEFAULT_TRACK_POINTS;

  const { toMinimap, pathD } = useMemo(() => {
    // Compute bounding box
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of trackPoints) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }

    const rangeX = maxX - minX || 1;
    const rangeZ = maxZ - minZ || 1;
    const scale = (SIZE - PADDING * 2) / Math.max(rangeX, rangeZ);
    const offsetX = -minX * scale + (SIZE - rangeX * scale) / 2;
    const offsetZ = -minZ * scale + (SIZE - rangeZ * scale) / 2;

    const toMinimap = (x: number, z: number) => ({
      mx: x * scale + offsetX,
      my: z * scale + offsetZ,
    });

    const pathPoints = trackPoints.map(p => toMinimap(p.x, p.z));
    const pathD = pathPoints
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.mx} ${p.my}`)
      .join(' ') + ' Z';

    return { toMinimap, pathD };
  }, [trackPoints]);

  return (
    <div className="absolute top-20 right-6 z-40 pointer-events-none">
      <svg width={SIZE} height={SIZE} className="opacity-80">
        <rect width={SIZE} height={SIZE} fill="rgba(0,0,0,0.6)" rx="8" />

        {/* Track path */}
        <path d={pathD} fill="none" stroke="#555" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="#888" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />

        {/* Players */}
        {players.map(player => {
          const pos = toMinimap(player.car.x, player.car.z);
          const isLocal = player.id === localPlayerId;
          return (
            <circle
              key={player.id}
              cx={pos.mx}
              cy={pos.my}
              r={isLocal ? 5 : 3.5}
              fill={player.color}
              stroke={isLocal ? 'white' : 'none'}
              strokeWidth={isLocal ? 2 : 0}
            />
          );
        })}
      </svg>
    </div>
  );
}
