import type { PlayerState, GameState, MissileState, OilSlickState, PowerUpState } from '../shared/types';
import { CAR_COLORS, MAX_PLAYERS } from '../shared/types';
import { getGridPosition } from './track';
import { createPowerUpSpawns } from './power-ups';

export interface Room {
  players: Map<number, { ws: any; state: PlayerState; input: any }>;
  gameState: GameState;
  missiles: MissileState[];
  oilSlicks: OilSlickState[];
  powerUps: PowerUpState[];
  nextPlayerId: number;
  raceStartTime: number;
  hostId: number;
}

let room: Room | null = null;

export function getOrCreateRoom(): Room {
  if (!room) {
    room = {
      players: new Map(),
      gameState: {
        players: [],
        powerUps: [],
        missiles: [],
        oilSlicks: [],
        racePhase: 'lobby',
        countdownValue: 0,
        raceTime: 0,
      },
      missiles: [],
      oilSlicks: [],
      powerUps: createPowerUpSpawns(),
      nextPlayerId: 0,
      raceStartTime: 0,
      hostId: -1,
    };
  }
  return room;
}

export function addPlayer(ws: any): PlayerState | null {
  const r = getOrCreateRoom();

  if (r.players.size >= MAX_PLAYERS) return null;
  if (r.gameState.racePhase === 'racing') return null;

  const id = r.nextPlayerId++;
  const grid = getGridPosition(r.players.size);
  const color = CAR_COLORS[id % CAR_COLORS.length];

  const state: PlayerState = {
    id,
    name: `Player ${id + 1}`,
    color,
    car: {
      x: grid.x,
      y: 0,
      z: grid.z,
      rotationY: grid.rotation,
      velocityX: 0,
      velocityZ: 0,
      velocityY: 0,
      speed: 0,
      steerAngle: 0,
      drifting: false,
      airborne: false,
    },
    lap: 0,
    checkpoint: 0,
    position: id + 1,
    item: null,
    shielded: false,
    spinningOut: false,
    lightningSlowed: false,
    boosting: false,
    finished: false,
    finishTime: 0,
  };

  r.players.set(id, {
    ws,
    state,
    input: { accelerate: false, brake: false, steerLeft: false, steerRight: false, useItem: false, seq: 0 },
  });

  // First player becomes host
  if (r.hostId === -1) {
    r.hostId = id;
  }

  return state;
}

export function removePlayer(id: number): void {
  const r = getOrCreateRoom();
  r.players.delete(id);

  if (r.players.size === 0) {
    room = null;
  } else if (r.hostId === id) {
    // Transfer host to the next player
    const nextPlayer = r.players.keys().next().value;
    r.hostId = nextPlayer!;
  }
}

export function resetForRace(): void {
  const r = getOrCreateRoom();
  let idx = 0;

  for (const [, player] of r.players) {
    const grid = getGridPosition(idx++);
    player.state.car = {
      x: grid.x, y: 0, z: grid.z,
      rotationY: grid.rotation,
      velocityX: 0, velocityZ: 0, velocityY: 0,
      speed: 0, steerAngle: 0, drifting: false, airborne: false,
    };
    player.state.lap = 0;
    player.state.checkpoint = 0;
    player.state.position = idx;
    player.state.item = null;
    player.state.shielded = false;
    player.state.spinningOut = false;
    player.state.lightningSlowed = false;
    player.state.boosting = false;
    player.state.finished = false;
    player.state.finishTime = 0;
  }

  r.missiles = [];
  r.oilSlicks = [];
  r.powerUps = createPowerUpSpawns();
}

export function getRoom(): Room | null {
  return room;
}
