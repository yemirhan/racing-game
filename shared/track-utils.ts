import type { TrackData } from './types';

interface Point2D {
  x: number;
  z: number;
}

// Catmull-Rom spline interpolation for a closed loop
function catmullRomPoint(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D, t: number): Point2D {
  const tt = t * t;
  const ttt = tt * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * tt + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * ttt),
    z: 0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * tt + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * ttt),
  };
}

// Get spline points from control points (closed loop)
export function getSplineFromPoints(points: Point2D[], numSamples: number = 500): Point2D[] {
  const result: Point2D[] = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const segments = Math.ceil(numSamples / n);
    for (let t = 0; t < segments; t++) {
      result.push(catmullRomPoint(p0, p1, p2, p3, t / segments));
    }
  }
  return result;
}

// Compute arc lengths along spline
function computeArcLengths(spline: Point2D[]): number[] {
  const lengths = [0];
  for (let i = 1; i < spline.length; i++) {
    const dx = spline[i].x - spline[i - 1].x;
    const dz = spline[i].z - spline[i - 1].z;
    lengths.push(lengths[i - 1] + Math.sqrt(dx * dx + dz * dz));
  }
  return lengths;
}

// Get point at a fraction of total arc length
function getPointAtArcFraction(spline: Point2D[], arcLengths: number[], fraction: number): { point: Point2D; index: number } {
  const totalLength = arcLengths[arcLengths.length - 1];
  const targetLength = fraction * totalLength;
  for (let i = 1; i < arcLengths.length; i++) {
    if (arcLengths[i] >= targetLength) {
      return { point: { x: spline[i].x, z: spline[i].z }, index: i };
    }
  }
  return { point: spline[spline.length - 1], index: spline.length - 1 };
}

// Compute tangent direction at a spline index
function getTangent(spline: Point2D[], index: number): number {
  const n = spline.length;
  const next = spline[(index + 1) % n];
  const prev = spline[(index - 1 + n) % n];
  return Math.atan2(next.x - prev.x, next.z - prev.z);
}

// Compute curvature at a spline index (higher = sharper turn)
function getCurvature(spline: Point2D[], index: number): number {
  const n = spline.length;
  const prev = spline[(index - 1 + n) % n];
  const curr = spline[index];
  const next = spline[(index + 1) % n];
  const dx1 = curr.x - prev.x, dz1 = curr.z - prev.z;
  const dx2 = next.x - curr.x, dz2 = next.z - curr.z;
  const cross = dx1 * dz2 - dz1 * dx2;
  const len1 = Math.sqrt(dx1 * dx1 + dz1 * dz1);
  const len2 = Math.sqrt(dx2 * dx2 + dz2 * dz2);
  if (len1 < 0.001 || len2 < 0.001) return 0;
  return Math.abs(cross) / (len1 * len2);
}

export function generateCheckpoints(points: Point2D[], count: number = 6): TrackData['checkpoints'] {
  const spline = getSplineFromPoints(points, 500);
  const arcLengths = computeArcLengths(spline);
  const checkpoints: TrackData['checkpoints'] = [];
  for (let i = 0; i < count; i++) {
    const fraction = i / count;
    const { point } = getPointAtArcFraction(spline, arcLengths, fraction);
    checkpoints.push({ point, index: i });
  }
  return checkpoints;
}

export function generatePowerUpLocations(points: Point2D[], count: number = 7): Point2D[] {
  const spline = getSplineFromPoints(points, 500);
  const arcLengths = computeArcLengths(spline);
  const locations: Point2D[] = [];
  // Offset by half a step from checkpoints
  for (let i = 0; i < count; i++) {
    const fraction = (i + 0.5) / count;
    const { point } = getPointAtArcFraction(spline, arcLengths, fraction % 1);
    locations.push(point);
  }
  return locations;
}

export function generateRampZones(points: Point2D[], count: number = 3): TrackData['rampZones'] {
  const spline = getSplineFromPoints(points, 500);
  const arcLengths = computeArcLengths(spline);

  // Find the straightest sections (lowest curvature)
  const sectionCount = 20;
  const sections: { fraction: number; curvature: number; index: number }[] = [];
  for (let i = 0; i < sectionCount; i++) {
    const fraction = i / sectionCount;
    const { index } = getPointAtArcFraction(spline, arcLengths, fraction);
    const curvature = getCurvature(spline, index);
    sections.push({ fraction, curvature, index });
  }
  sections.sort((a, b) => a.curvature - b.curvature);

  const ramps: TrackData['rampZones'] = [];
  const usedFractions: number[] = [];
  for (const section of sections) {
    if (ramps.length >= count) break;
    // Ensure ramps aren't too close together
    const tooClose = usedFractions.some(f => {
      const diff = Math.abs(f - section.fraction);
      return Math.min(diff, 1 - diff) < 0.15;
    });
    if (tooClose) continue;

    const { point, index } = getPointAtArcFraction(spline, arcLengths, section.fraction);
    const direction = getTangent(spline, index);
    ramps.push({
      x: point.x,
      z: point.z,
      radius: 6,
      height: 2.0 + Math.random() * 0.5,
      direction,
    });
    usedFractions.push(section.fraction);
  }
  return ramps;
}

export function computeStartDirection(points: Point2D[]): number {
  const last = points[points.length - 1];
  const first = points[0];
  return Math.atan2(first.x - last.x, first.z - last.z);
}

export function generateGridPosition(
  playerIndex: number,
  startPoint: Point2D,
  startDirection: number,
): { x: number; z: number; rotation: number } {
  const row = Math.floor(playerIndex / 2);
  const col = playerIndex % 2;
  const lateralOffset = col === 0 ? -2.5 : 2.5;
  const behindOffset = row * -4;

  // Rotate offsets by start direction
  const cosD = Math.cos(startDirection);
  const sinD = Math.sin(startDirection);
  // lateral is perpendicular to direction, behind is opposite to direction
  const perpX = cosD; // perpendicular
  const perpZ = -sinD;
  const fwdX = sinD; // forward direction
  const fwdZ = cosD;

  return {
    x: startPoint.x + perpX * lateralOffset + fwdX * behindOffset,
    z: startPoint.z + perpZ * lateralOffset + fwdZ * behindOffset,
    rotation: startDirection,
  };
}

export function validateTrack(track: Partial<TrackData>): string | null {
  if (!track.points || track.points.length < 6) {
    return 'Track must have at least 6 points';
  }
  if (!track.name || track.name.trim().length === 0) {
    return 'Track must have a name';
  }
  if (track.width !== undefined && (track.width < 6 || track.width > 30)) {
    return 'Track width must be between 6 and 30';
  }
  // Check reasonable spacing
  for (let i = 0; i < track.points.length; i++) {
    const next = track.points[(i + 1) % track.points.length];
    const dx = next.x - track.points[i].x;
    const dz = next.z - track.points[i].z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 2) {
      return `Points ${i} and ${(i + 1) % track.points.length} are too close (${dist.toFixed(1)} units)`;
    }
  }
  return null;
}
