import type { PlayerState, MissileState, OilSlickState, PowerUpState } from '../shared/types';
import { PowerUpType, MISSILE_SPEED, POWERUP_RESPAWN_TIME, LIGHTNING_DURATION } from '../shared/types';
import { getActiveTrack } from './track';

let nextMissileId = 0;
let nextOilSlickId = 0;

export function createPowerUpSpawns(): PowerUpState[] {
  return getActiveTrack().powerUpLocations.map((loc, i) => ({
    id: i,
    x: loc.x,
    z: loc.z,
    active: true,
    type: randomPowerUpType(),
  }));
}

function randomPowerUpType(): PowerUpType {
  const r = Math.random();
  if (r < 0.25) return PowerUpType.BOOST;
  if (r < 0.50) return PowerUpType.MISSILE;
  if (r < 0.70) return PowerUpType.SHIELD;
  if (r < 0.80) return PowerUpType.OIL_SLICK;
  if (r < 0.90) return PowerUpType.LIGHTNING;
  return PowerUpType.SWAP;
}

export function checkPowerUpPickup(
  player: PlayerState,
  powerUps: PowerUpState[],
): PowerUpState | null {
  if (player.item !== null) return null; // already holding item

  for (const pu of powerUps) {
    if (!pu.active) continue;
    const dx = player.car.x - pu.x;
    const dz = player.car.z - pu.z;
    if (dx * dx + dz * dz < 4) { // pickup radius ~2
      pu.active = false;
      player.item = pu.type;
      // Schedule respawn
      setTimeout(() => {
        pu.active = true;
        pu.type = randomPowerUpType();
      }, POWERUP_RESPAWN_TIME);
      return pu;
    }
  }
  return null;
}

export function useItem(
  player: PlayerState,
  missiles: MissileState[],
  oilSlicks: OilSlickState[],
  allPlayers: PlayerState[],
): { type: 'boost' } | { type: 'missile'; missile: MissileState } | { type: 'shield' } | { type: 'oil'; slick: OilSlickState } | { type: 'lightning'; affectedIds: number[] } | { type: 'swap'; targetId: number } | null {
  if (player.item === null) return null;

  const item = player.item;
  player.item = null;

  switch (item) {
    case PowerUpType.BOOST:
      player.boosting = true;
      setTimeout(() => { player.boosting = false; }, 2000);
      return { type: 'boost' };

    case PowerUpType.MISSILE: {
      const missile: MissileState = {
        id: nextMissileId++,
        x: player.car.x + Math.sin(player.car.rotationY) * 2,
        z: player.car.z + Math.cos(player.car.rotationY) * 2,
        rotationY: player.car.rotationY,
        ownerId: player.id,
      };
      missiles.push(missile);
      return { type: 'missile', missile };
    }

    case PowerUpType.SHIELD:
      player.shielded = true;
      setTimeout(() => { player.shielded = false; }, 8000);
      return { type: 'shield' };

    case PowerUpType.OIL_SLICK: {
      const slick: OilSlickState = {
        id: nextOilSlickId++,
        x: player.car.x - Math.sin(player.car.rotationY) * 3,
        z: player.car.z - Math.cos(player.car.rotationY) * 3,
        ownerId: player.id,
      };
      oilSlicks.push(slick);
      return { type: 'oil', slick };
    }

    case PowerUpType.LIGHTNING: {
      const affectedIds: number[] = [];
      for (const other of allPlayers) {
        if (other.id === player.id) continue;
        if (other.position < player.position) {
          other.lightningSlowed = true;
          affectedIds.push(other.id);
          setTimeout(() => { other.lightningSlowed = false; }, LIGHTNING_DURATION);
        }
      }
      return { type: 'lightning', affectedIds };
    }

    case PowerUpType.SWAP: {
      const target = allPlayers.find(p => p.position === player.position - 1);
      if (!target) {
        player.item = item; // restore item if no target
        return null;
      }
      const tmpX = player.car.x;
      const tmpZ = player.car.z;
      const tmpRot = player.car.rotationY;
      player.car.x = target.car.x;
      player.car.z = target.car.z;
      player.car.rotationY = target.car.rotationY;
      target.car.x = tmpX;
      target.car.z = tmpZ;
      target.car.rotationY = tmpRot;
      return { type: 'swap', targetId: target.id };
    }
  }
}

export function updateMissiles(
  missiles: MissileState[],
  players: PlayerState[],
  dt: number,
): PlayerState[] {
  const hitPlayers: PlayerState[] = [];

  for (let i = missiles.length - 1; i >= 0; i--) {
    const m = missiles[i];
    m.x += Math.sin(m.rotationY) * MISSILE_SPEED * dt;
    m.z += Math.cos(m.rotationY) * MISSILE_SPEED * dt;

    // Check hit against players
    let hit = false;
    for (const p of players) {
      if (p.id === m.ownerId) continue;
      const dx = p.car.x - m.x;
      const dz = p.car.z - m.z;
      if (dx * dx + dz * dz < 4) {
        if (p.shielded) {
          p.shielded = false;
        } else {
          p.spinningOut = true;
          setTimeout(() => { p.spinningOut = false; }, 1500);
          hitPlayers.push(p);
        }
        hit = true;
        break;
      }
    }

    // Remove if hit or out of bounds
    if (hit || Math.abs(m.x) > 200 || Math.abs(m.z) > 200) {
      missiles.splice(i, 1);
    }
  }

  return hitPlayers;
}

export function checkOilSlicks(
  players: PlayerState[],
  oilSlicks: OilSlickState[],
): void {
  for (let i = oilSlicks.length - 1; i >= 0; i--) {
    const slick = oilSlicks[i];
    for (const p of players) {
      if (p.id === slick.ownerId) continue;
      if (p.spinningOut) continue;
      const dx = p.car.x - slick.x;
      const dz = p.car.z - slick.z;
      if (dx * dx + dz * dz < 3) {
        if (p.shielded) {
          p.shielded = false;
        } else {
          p.spinningOut = true;
          setTimeout(() => { p.spinningOut = false; }, 1500);
        }
        oilSlicks.splice(i, 1);
        break;
      }
    }
  }
}
