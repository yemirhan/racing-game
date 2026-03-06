import type { CarState, PlayerInput, PlayerState } from '../shared/types';
import {
  MAX_SPEED, ACCELERATION, BRAKE_FORCE, FRICTION,
  STEER_SPEED, MAX_STEER, STEER_RETURN_SPEED,
  DRIFT_FACTOR, BOOST_SPEED_MULT, CAR_WIDTH, CAR_LENGTH,
} from '../shared/types';
import { isOnTrack, nearestTrackPoint, type TrackPoint } from './track';
import { isOnRamp, getTrackHeight, getActiveTrack } from './track';

export function updateCarPhysics(
  player: PlayerState,
  input: PlayerInput,
  dt: number,
  splinePoints: TrackPoint[],
): void {
  const car = player.car;

  if (player.spinningOut) {
    // Spinning out - no control, just spin and slow down
    car.rotationY += 8 * dt;
    car.speed *= (1 - 3 * dt);
    car.x += car.velocityX * dt;
    car.z += car.velocityZ * dt;
    car.velocityX *= (1 - 3 * dt);
    car.velocityZ *= (1 - 3 * dt);
    return;
  }

  // Steering
  if (input.steerLeft) {
    car.steerAngle = Math.min(car.steerAngle + STEER_SPEED * dt, MAX_STEER);
  } else if (input.steerRight) {
    car.steerAngle = Math.max(car.steerAngle - STEER_SPEED * dt, -MAX_STEER);
  } else {
    // Return to center
    if (car.steerAngle > 0) {
      car.steerAngle = Math.max(0, car.steerAngle - STEER_RETURN_SPEED * dt);
    } else {
      car.steerAngle = Math.min(0, car.steerAngle + STEER_RETURN_SPEED * dt);
    }
  }

  // Acceleration / braking
  const lightningMult = player.lightningSlowed ? 0.6 : 1.0;
  const maxSpd = (player.boosting ? MAX_SPEED * BOOST_SPEED_MULT : MAX_SPEED) * lightningMult;

  if (input.accelerate) {
    car.speed = Math.min(car.speed + ACCELERATION * dt, maxSpd);
  } else if (input.brake) {
    car.speed -= BRAKE_FORCE * dt;
    if (car.speed < -MAX_SPEED * 0.3) car.speed = -MAX_SPEED * 0.3; // reverse limit
  } else {
    // Friction
    if (car.speed > 0) {
      car.speed = Math.max(0, car.speed - FRICTION * dt);
    } else if (car.speed < 0) {
      car.speed = Math.min(0, car.speed + FRICTION * dt);
    }
  }

  // Apply steering to rotation (only when moving)
  if (Math.abs(car.speed) > 0.5) {
    const turnRate = car.steerAngle * (car.speed / MAX_SPEED) * 2.5;
    car.rotationY += turnRate * dt;
  }

  // Calculate velocity from speed and rotation
  const targetVx = Math.sin(car.rotationY) * car.speed;
  const targetVz = Math.cos(car.rotationY) * car.speed;

  // Drift: blend between current velocity and target (less blend = more drift)
  car.velocityX = car.velocityX * (1 - DRIFT_FACTOR) + targetVx * DRIFT_FACTOR;
  car.velocityZ = car.velocityZ * (1 - DRIFT_FACTOR) + targetVz * DRIFT_FACTOR;

  car.drifting = Math.abs(car.steerAngle) > MAX_STEER * 0.6 && Math.abs(car.speed) > MAX_SPEED * 0.5;

  // Update position
  car.x += car.velocityX * dt;
  car.z += car.velocityZ * dt;
  // Y-axis physics (ramps and gravity)
  const groundHeight = getTrackHeight(car.x, car.z);

  if (car.y > groundHeight + 0.1) {
    // Airborne - apply gravity
    car.velocityY -= 30 * dt; // gravity
    car.y += car.velocityY * dt;
    car.airborne = true;
    // Reduce steering when airborne
    car.steerAngle *= 0.2;
  } else {
    // On ground
    car.y = groundHeight;
    car.airborne = false;

    // Check if entering a ramp zone - launch upward
    const ramp = isOnRamp(car.x, car.z);
    if (ramp && car.speed > 5) {
      car.velocityY = Math.abs(car.speed) * 0.3;
    } else {
      car.velocityY = 0;
    }
  }

  // Off-track slowdown
  if (!isOnTrack(car.x, car.z, splinePoints)) {
    car.speed *= 0.95;
    // Gently push back toward track
    const nearest = nearestTrackPoint(car.x, car.z, splinePoints);
    const dx = nearest.x - car.x;
    const dz = nearest.z - car.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > 0) {
      car.x += (dx / dist) * 0.6;
      car.z += (dz / dist) * 0.6;
    }
  }
}

// Simple circle-based collision between two cars
export function resolveCarCollision(a: PlayerState, b: PlayerState): void {
  const dx = b.car.x - a.car.x;
  const dz = b.car.z - a.car.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  const minDist = CAR_WIDTH * 1.5;

  if (dist < minDist && dist > 0.001) {
    const overlap = (minDist - dist) / 2;
    const nx = dx / dist;
    const nz = dz / dist;

    // Push apart
    a.car.x -= nx * overlap;
    a.car.z -= nz * overlap;
    b.car.x += nx * overlap;
    b.car.z += nz * overlap;

    // Bounce velocities
    const dvx = a.car.velocityX - b.car.velocityX;
    const dvz = a.car.velocityZ - b.car.velocityZ;
    const dot = dvx * nx + dvz * nz;

    if (dot > 0) {
      const bounce = 0.5;
      a.car.velocityX -= bounce * dot * nx;
      a.car.velocityZ -= bounce * dot * nz;
      b.car.velocityX += bounce * dot * nx;
      b.car.velocityZ += bounce * dot * nz;

      a.car.speed *= 0.9;
      b.car.speed *= 0.9;
    }
  }
}
