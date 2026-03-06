import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../hooks/useGameState';

// Default track points (fallback)
const DEFAULT_TRACK_POINTS = [
  { x: 0, z: -80 }, { x: 0, z: -45 }, { x: 0, z: -10 },
  { x: 25, z: 20 }, { x: 65, z: 40 }, { x: 105, z: 40 },
  { x: 135, z: 25 }, { x: 155, z: 0 },
  { x: 160, z: -35 }, { x: 150, z: -65 },
  { x: 120, z: -85 }, { x: 95, z: -75 }, { x: 72, z: -92 },
  { x: 50, z: -110 }, { x: 25, z: -108 },
  { x: 8, z: -102 }, { x: 0, z: -97 },
];

const DEFAULT_WIDTH = 14;
const DEFAULT_RAMPS = [
  { x: 0, z: -45, radius: 6, height: 2.5, direction: 0 },
  { x: 135, z: 25, radius: 6, height: 2.0, direction: -0.5 },
  { x: 50, z: -110, radius: 6, height: 2.0, direction: 1.2 },
];

const NUM_SPLINE_POINTS = 400;
const UP = new THREE.Vector3(0, 1, 0);

function getSplineCurve(trackPoints: { x: number; z: number }[]): THREE.CatmullRomCurve3 {
  const pts = trackPoints.map(p => new THREE.Vector3(p.x, 0, p.z));
  return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
}

function getPerpendicularAtT(curve: THREE.CatmullRomCurve3, t: number): THREE.Vector3 {
  const tangent = curve.getTangentAt(t);
  return new THREE.Vector3().crossVectors(tangent, UP).normalize();
}

function buildTrackGeometry(curve: THREE.CatmullRomCurve3, width: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const n = NUM_SPLINE_POINTS;
  const halfW = width / 2;

  for (let i = 0; i < n; i++) {
    const t = i / n;
    const point = curve.getPointAt(t);
    const perp = getPerpendicularAtT(curve, t);

    positions.push(point.x + perp.x * halfW, 0.01, point.z + perp.z * halfW);
    positions.push(point.x - perp.x * halfW, 0.01, point.z - perp.z * halfW);

    normals.push(0, 1, 0, 0, 1, 0);

    const u = i / n;
    uvs.push(0, u, 1, u);

    const vi = i * 2;
    const ni = ((i + 1) % n) * 2;
    indices.push(vi, vi + 1, ni);
    indices.push(vi + 1, ni + 1, ni);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  return geo;
}

function buildCurbGeometry(curve: THREE.CatmullRomCurve3, width: number, side: 'left' | 'right'): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const n = NUM_SPLINE_POINTS;
  const curbWidth = 1.2;
  const curbHeight = 0.15;
  const halfW = width / 2;
  const sign = side === 'left' ? 1 : -1;

  // 3D raised curbs: 4 verts per point (inner-bottom, outer-bottom, inner-top, outer-top)
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const point = curve.getPointAt(t);
    const perp = getPerpendicularAtT(curve, t);

    const innerDist = sign * halfW;
    const outerDist = sign * (halfW + curbWidth);

    // Alternating red/white every 5 segments
    const segGroup = Math.floor(i / 5);
    const isRed = segGroup % 2 === 0;
    const r = isRed ? 0.8 : 1.0;
    const g = isRed ? 0.133 : 1.0;
    const b = isRed ? 0.133 : 1.0;

    // Bottom inner (0), bottom outer (1), top inner (2), top outer (3)
    positions.push(point.x + perp.x * innerDist, 0.02, point.z + perp.z * innerDist);
    colors.push(r, g, b);
    positions.push(point.x + perp.x * outerDist, 0.02, point.z + perp.z * outerDist);
    colors.push(r, g, b);
    positions.push(point.x + perp.x * innerDist, 0.02 + curbHeight, point.z + perp.z * innerDist);
    colors.push(r, g, b);
    positions.push(point.x + perp.x * outerDist, 0.02 + curbHeight, point.z + perp.z * outerDist);
    colors.push(r, g, b);

    const vi = i * 4;
    const ni = ((i + 1) % n) * 4;

    // Top face
    indices.push(vi + 2, vi + 3, ni + 2);
    indices.push(vi + 3, ni + 3, ni + 2);

    // Outer side face
    indices.push(vi + 1, ni + 1, vi + 3);
    indices.push(ni + 1, ni + 3, vi + 3);

    // Inner side face
    indices.push(vi, vi + 2, ni);
    indices.push(vi + 2, ni + 2, ni);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCenterLineGeometry(curve: THREE.CatmullRomCurve3): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const n = NUM_SPLINE_POINTS;
  const dashWidth = 0.3;
  let vertCount = 0;

  for (let i = 0; i < n; i++) {
    // Every other 4-point interval: dash on, dash off
    const group = Math.floor(i / 4);
    if (group % 2 !== 0) continue;

    const t = i / n;
    const point = curve.getPointAt(t);
    const perp = getPerpendicularAtT(curve, t);
    const nextT = ((i + 1) % n) / n;
    const nextPoint = curve.getPointAt(nextT);
    const nextPerp = getPerpendicularAtT(curve, nextT);

    const halfD = dashWidth / 2;

    const v0 = vertCount;
    positions.push(
      point.x + perp.x * halfD, 0.025, point.z + perp.z * halfD,
      point.x - perp.x * halfD, 0.025, point.z - perp.z * halfD,
      nextPoint.x + nextPerp.x * halfD, 0.025, nextPoint.z + nextPerp.z * halfD,
      nextPoint.x - nextPerp.x * halfD, 0.025, nextPoint.z - nextPerp.z * halfD,
    );

    indices.push(v0, v0 + 1, v0 + 2);
    indices.push(v0 + 1, v0 + 3, v0 + 2);
    vertCount += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCheckerboardTexture(): THREE.DataTexture {
  const size = 64;
  const blockSize = 8;
  const data = new Uint8Array(size * size * 4);
  const color1 = { r: 45, g: 90, b: 30 };   // #2d5a1e
  const color2 = { r: 58, g: 122, b: 42 };  // #3a7a2a

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const bx = Math.floor(x / blockSize);
      const by = Math.floor(y / blockSize);
      const c = (bx + by) % 2 === 0 ? color1 : color2;
      const idx = (y * size + x) * 4;
      data[idx] = c.r;
      data[idx + 1] = c.g;
      data[idx + 2] = c.b;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(25, 25);
  tex.needsUpdate = true;
  return tex;
}

function createFinishLineTexture(): THREE.DataTexture {
  const w = 16, h = 4;
  const data = new Uint8Array(w * h * 4);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const isBlack = (x + y) % 2 === 0;
      const idx = (y * w + x) * 4;
      const v = isBlack ? 0 : 255;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 1);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export default function Track() {
  const activeTrack = useGameStore(s => s.activeTrack);

  const trackPoints = activeTrack?.points ?? DEFAULT_TRACK_POINTS;
  const trackWidth = activeTrack?.width ?? DEFAULT_WIDTH;
  const ramps = activeTrack?.rampZones ?? DEFAULT_RAMPS;
  const finishPoint = activeTrack?.checkpoints?.[0]?.point ?? trackPoints[0];

  const { trackGeo, curbLeftGeo, curbRightGeo, centerLineGeo, finishLinePos, treePositions, groundTex, finishTex } = useMemo(() => {
    const curve = getSplineCurve(trackPoints);

    // Generate spline samples for distance checking
    const splineSamples: { x: number; z: number }[] = [];
    for (let i = 0; i < NUM_SPLINE_POINTS; i++) {
      const pt = curve.getPointAt(i / NUM_SPLINE_POINTS);
      splineSamples.push({ x: pt.x, z: pt.z });
    }

    // Compute bounding box center for tree placement
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const sp of splineSamples) {
      if (sp.x < minX) minX = sp.x;
      if (sp.x > maxX) maxX = sp.x;
      if (sp.z < minZ) minZ = sp.z;
      if (sp.z > maxZ) maxZ = sp.z;
    }
    const centerX = (minX + maxX) / 2;
    const centerZ = (minZ + maxZ) / 2;
    const radius = Math.max(maxX - minX, maxZ - minZ) / 2 + 30;

    // Generate tree positions that don't overlap the track
    const minDistFromTrack = trackWidth / 2 + 5;
    const trees: { x: number; z: number }[] = [];
    for (let i = 0; i < 80; i++) {
      const angle = (i / 80) * Math.PI * 2;
      const r = radius + Math.sin(i * 3) * 30;
      const x = Math.cos(angle) * r + centerX;
      const z = Math.sin(angle) * r + centerZ;

      let minDist = Infinity;
      for (const sp of splineSamples) {
        const dx = x - sp.x;
        const dz = z - sp.z;
        const dist = dx * dx + dz * dz;
        if (dist < minDist) minDist = dist;
      }
      if (Math.sqrt(minDist) > minDistFromTrack) {
        trees.push({ x, z });
      }
    }

    return {
      trackGeo: buildTrackGeometry(curve, trackWidth),
      curbLeftGeo: buildCurbGeometry(curve, trackWidth, 'left'),
      curbRightGeo: buildCurbGeometry(curve, trackWidth, 'right'),
      centerLineGeo: buildCenterLineGeometry(curve),
      finishLinePos: new THREE.Vector3(finishPoint.x, 0.03, finishPoint.z),
      treePositions: trees,
      groundTex: createCheckerboardTexture(),
      finishTex: createFinishLineTexture(),
    };
  }, [trackPoints, trackWidth, finishPoint]);

  return (
    <group>
      {/* Ground with checkerboard grass */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01}>
        <planeGeometry args={[500, 500]} />
        <meshStandardMaterial map={groundTex} />
      </mesh>

      {/* Track road - darker asphalt */}
      <mesh geometry={trackGeo}>
        <meshStandardMaterial color="#3a3a3a" roughness={0.8} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>

      {/* Center lane dashes */}
      <mesh geometry={centerLineGeo}>
        <meshBasicMaterial color="#ffffff" opacity={0.7} transparent depthWrite={false} side={THREE.DoubleSide} />
      </mesh>

      {/* 3D Raised Curbs with alternating red/white */}
      <mesh geometry={curbLeftGeo}>
        <meshStandardMaterial vertexColors roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={curbRightGeo}>
        <meshStandardMaterial vertexColors roughness={0.6} side={THREE.DoubleSide} />
      </mesh>

      {/* Checkered finish line */}
      <mesh position={[finishLinePos.x, 0.04, finishLinePos.z]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[trackWidth, 2]} />
        <meshStandardMaterial map={finishTex} />
      </mesh>

      {/* Start line markers */}
      <mesh position={[finishLinePos.x - trackWidth / 2 - 1, 1.5, finishLinePos.z]}>
        <boxGeometry args={[0.3, 3, 0.3]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[finishLinePos.x + trackWidth / 2 + 1, 1.5, finishLinePos.z]}>
        <boxGeometry args={[0.3, 3, 0.3]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>

      {/* Multi-layer trees */}
      {treePositions.map((pos, i) => {
        const trunkHeight = 2.5 + (i % 3) * 0.5;
        return (
          <group key={i} position={[pos.x, 0, pos.z]}>
            {/* Trunk */}
            <mesh position-y={trunkHeight / 2}>
              <cylinderGeometry args={[0.2, 0.3, trunkHeight, 6]} />
              <meshStandardMaterial color="#5c3a1e" />
            </mesh>
            {/* Bottom cone */}
            <mesh position-y={trunkHeight + 1.0}>
              <coneGeometry args={[2.0, 2.0, 6]} />
              <meshStandardMaterial color="#1a6b1a" />
            </mesh>
            {/* Middle cone */}
            <mesh position-y={trunkHeight + 2.2}>
              <coneGeometry args={[1.5, 1.8, 6]} />
              <meshStandardMaterial color="#228b22" />
            </mesh>
            {/* Top cone */}
            <mesh position-y={trunkHeight + 3.2}>
              <coneGeometry args={[0.9, 1.5, 6]} />
              <meshStandardMaterial color="#2ea62e" />
            </mesh>
          </group>
        );
      })}

      {/* Ramps with side walls and top band */}
      {ramps.map((ramp, i) => (
        <group key={`ramp-${i}`}>
          <mesh position={[ramp.x, ramp.height / 2, ramp.z]} rotation-y={ramp.direction}>
            <boxGeometry args={[10, ramp.height, 12]} />
            <meshStandardMaterial color="#ff8800" opacity={0.0} transparent />
          </mesh>
          <group position={[ramp.x, 0, ramp.z]} rotation-y={ramp.direction}>
            {/* Main ramp surfaces */}
            <mesh position={[0, ramp.height * 0.25, 3]} rotation-x={-Math.atan2(ramp.height, 6)}>
              <planeGeometry args={[10, 7]} />
              <meshStandardMaterial color="#ffaa44" roughness={0.6} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, ramp.height * 0.25, -3]} rotation-x={Math.atan2(ramp.height, 6)} rotation-y={Math.PI}>
              <planeGeometry args={[10, 7]} />
              <meshStandardMaterial color="#ffaa44" roughness={0.6} side={THREE.DoubleSide} />
            </mesh>
            {/* Side walls */}
            <mesh position={[-5, ramp.height * 0.3, 0]}>
              <boxGeometry args={[0.3, ramp.height * 0.8, 12]} />
              <meshStandardMaterial color="#cc7722" roughness={0.7} />
            </mesh>
            <mesh position={[5, ramp.height * 0.3, 0]}>
              <boxGeometry args={[0.3, ramp.height * 0.8, 12]} />
              <meshStandardMaterial color="#cc7722" roughness={0.7} />
            </mesh>
            {/* Top band */}
            <mesh position={[0, ramp.height + 0.05, 0]} rotation-x={-Math.PI / 2}>
              <planeGeometry args={[10, 1]} />
              <meshStandardMaterial color="#ffdd88" emissive="#ffdd88" emissiveIntensity={0.2} side={THREE.DoubleSide} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Grandstands with seat rows, back wall, and roof */}
      {[
        { x: finishLinePos.x - trackWidth / 2 - 4, z: finishLinePos.z, rotY: Math.PI / 2 },
        { x: finishLinePos.x + trackWidth / 2 + 4, z: finishLinePos.z, rotY: -Math.PI / 2 },
      ].map((stand, i) => (
        <group key={`stand-${i}`} position={[stand.x, 0, stand.z]} rotation-y={stand.rotY}>
          {/* Tiered platforms */}
          {[0, 1, 2, 3].map(row => (
            <group key={row}>
              {/* Platform */}
              <mesh position={[0, row * 1.2 + 0.6, -row * 0.8]}>
                <boxGeometry args={[20, 0.4, 1.5]} />
                <meshStandardMaterial color="#666666" />
              </mesh>
              {/* Red seat rows */}
              <mesh position={[0, row * 1.2 + 0.95, -row * 0.8]}>
                <boxGeometry args={[20, 0.15, 0.6]} />
                <meshStandardMaterial color="#cc3333" />
              </mesh>
            </group>
          ))}
          {/* Back wall */}
          <mesh position={[0, 2.8, -3.6]}>
            <boxGeometry args={[20, 5.6, 0.3]} />
            <meshStandardMaterial color="#555555" />
          </mesh>
          {/* Roof canopy */}
          <mesh position={[0, 5.8, -1.8]}>
            <boxGeometry args={[21, 0.15, 4.5]} />
            <meshStandardMaterial color="#444444" />
          </mesh>
        </group>
      ))}

      {/* Lamp posts along track */}
      {[0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((t, i) => {
        const curve = getSplineCurve(trackPoints);
        const point = curve.getPointAt(t);
        const perp = getPerpendicularAtT(curve, t);
        const side = i % 2 === 0 ? 1 : -1;
        const dist = trackWidth / 2 + 4;
        const lx = point.x + perp.x * dist * side;
        const lz = point.z + perp.z * dist * side;
        return (
          <group key={`lamp-${i}`} position={[lx, 0, lz]}>
            {/* Pole */}
            <mesh position-y={4}>
              <cylinderGeometry args={[0.1, 0.15, 8, 6]} />
              <meshStandardMaterial color="#555555" metalness={0.8} />
            </mesh>
            {/* Horizontal arm */}
            <mesh position={[side * -0.8, 7.8, 0]} rotation-z={side * Math.PI / 2}>
              <cylinderGeometry args={[0.06, 0.06, 1.6, 4]} />
              <meshStandardMaterial color="#555555" metalness={0.8} />
            </mesh>
            {/* Light housing */}
            <mesh position={[side * -1.5, 7.6, 0]}>
              <boxGeometry args={[0.5, 0.2, 0.5]} />
              <meshStandardMaterial color="#333333" />
            </mesh>
            {/* Glow halo */}
            <mesh position={[side * -1.5, 7.3, 0]}>
              <sphereGeometry args={[0.4, 8, 8]} />
              <meshBasicMaterial color="#ffffaa" transparent opacity={0.15} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
