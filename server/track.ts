// Track definition: a circuit defined by center points with width
// The track is an oval-ish circuit with some curves and hairpins

import type { TrackData } from '../shared/types';
import { getSplineFromPoints, generateCheckpoints, generatePowerUpLocations, generateRampZones, computeStartDirection, generateGridPosition } from '../shared/track-utils';

export interface TrackPoint {
  x: number;
  z: number;
}

export interface Checkpoint {
  point: TrackPoint;
  index: number;
}

export interface RampZone {
  x: number;
  z: number;
  radius: number;
  height: number;
  direction: number;
}

// Default track data
export const DEFAULT_TRACK: TrackData = {
  name: 'Default',
  points: [
    { x: 0, z: -80 }, { x: 0, z: -45 }, { x: 0, z: -10 },
    { x: 25, z: 20 }, { x: 65, z: 40 }, { x: 105, z: 40 },
    { x: 135, z: 25 }, { x: 155, z: 0 },
    { x: 160, z: -35 }, { x: 150, z: -65 },
    { x: 120, z: -85 }, { x: 95, z: -75 }, { x: 72, z: -92 },
    { x: 50, z: -110 }, { x: 25, z: -108 },
    { x: 8, z: -102 }, { x: 0, z: -97 },
  ],
  width: 14,
  checkpoints: [
    { point: { x: 0, z: -80 }, index: 0 },
    { point: { x: 65, z: 40 }, index: 1 },
    { point: { x: 155, z: 0 }, index: 2 },
    { point: { x: 150, z: -65 }, index: 3 },
    { point: { x: 95, z: -80 }, index: 4 },
    { point: { x: 25, z: -108 }, index: 5 },
  ],
  powerUpLocations: [
    { x: 0, z: -45 }, { x: 65, z: 40 }, { x: 135, z: 25 },
    { x: 155, z: -35 }, { x: 125, z: -85 }, { x: 75, z: -95 },
    { x: 25, z: -108 },
  ],
  rampZones: [
    { x: 0, z: -45, radius: 6, height: 2.5, direction: 0 },
    { x: 135, z: 25, radius: 6, height: 2.0, direction: -0.5 },
    { x: 50, z: -110, radius: 6, height: 2.0, direction: 1.2 },
  ],
};

// Mutable active track state
let activeTrack: TrackData = DEFAULT_TRACK;
let activeSplinePoints: TrackPoint[] = getSplineFromPoints(DEFAULT_TRACK.points, 500);

export function setActiveTrack(track: TrackData): void {
  activeTrack = track;
  activeSplinePoints = getSplineFromPoints(track.points, 500);
}

export function getActiveTrack(): TrackData {
  return activeTrack;
}

export function getActiveSplinePoints(): TrackPoint[] {
  return activeSplinePoints;
}

// Legacy exports for backward compatibility
export const TRACK_POINTS = DEFAULT_TRACK.points;
export const TRACK_WIDTH = DEFAULT_TRACK.width;
export const CHECKPOINTS = DEFAULT_TRACK.checkpoints;
export const NUM_CHECKPOINTS = DEFAULT_TRACK.checkpoints.length;
export const FINISH_LINE = DEFAULT_TRACK.checkpoints[0];
export const POWERUP_LOCATIONS = DEFAULT_TRACK.powerUpLocations;
export const RAMP_ZONES = DEFAULT_TRACK.rampZones;

export function isOnRamp(x: number, z: number, rampZones?: RampZone[]): RampZone | null {
  const zones = rampZones ?? activeTrack.rampZones;
  for (const ramp of zones) {
    const dx = x - ramp.x;
    const dz = z - ramp.z;
    if (dx * dx + dz * dz < ramp.radius * ramp.radius) {
      return ramp;
    }
  }
  return null;
}

export function getTrackHeight(x: number, z: number, rampZones?: RampZone[]): number {
  const ramp = isOnRamp(x, z, rampZones);
  if (!ramp) return 0;
  const dx = x - ramp.x;
  const dz = z - ramp.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const t = 1 - (dist / ramp.radius);
  return ramp.height * t * t;
}

export function getGridPosition(playerIndex: number): { x: number; z: number; rotation: number } {
  const startPoint = activeTrack.checkpoints[0]?.point ?? activeTrack.points[0];
  const startDirection = computeStartDirection(activeTrack.points);
  return generateGridPosition(playerIndex, startPoint, startDirection);
}

// Smooth track path interpolation using Catmull-Rom
export function getTrackSplinePoints(numPoints: number = 200): TrackPoint[] {
  return getSplineFromPoints(activeTrack.points, numPoints);
}

// Check if a point is on the track (within track width of the center-line)
export function isOnTrack(px: number, pz: number, splinePoints: TrackPoint[]): boolean {
  const halfWidth = activeTrack.width / 2;
  let minDist = Infinity;

  for (const pt of splinePoints) {
    const dx = px - pt.x;
    const dz = pz - pt.z;
    const dist = dx * dx + dz * dz;
    if (dist < minDist) minDist = dist;
  }

  return Math.sqrt(minDist) <= halfWidth + 2;
}

// Find nearest point on track (for off-track correction)
export function nearestTrackPoint(px: number, pz: number, splinePoints: TrackPoint[]): TrackPoint {
  let minDist = Infinity;
  let nearest = splinePoints[0];

  for (const pt of splinePoints) {
    const dx = px - pt.x;
    const dz = pz - pt.z;
    const dist = dx * dx + dz * dz;
    if (dist < minDist) {
      minDist = dist;
      nearest = pt;
    }
  }

  return nearest;
}
