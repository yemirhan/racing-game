// Message types between client and server
export enum MessageType {
  JOIN = 0,
  INPUT = 1,
  STATE = 2,
  POWER_UP = 3,
  RACE_EVENT = 4,
  LOBBY = 5,
  START_RACE = 6,
  PLAYER_LEFT = 7,
  SET_NAME = 8,
  CHAT = 9,
  TRACK_DATA = 10,
  SELECT_TRACK = 11,
}

export interface TrackData {
  name: string;
  points: { x: number; z: number }[];
  width: number;
  checkpoints: { point: { x: number; z: number }; index: number }[];
  powerUpLocations: { x: number; z: number }[];
  rampZones: { x: number; z: number; radius: number; height: number; direction: number }[];
}

export enum PowerUpType {
  BOOST = 0,
  MISSILE = 1,
  SHIELD = 2,
  OIL_SLICK = 3,
  LIGHTNING = 4,
  SWAP = 5,
}

export enum RaceEventType {
  COUNTDOWN = 0,
  RACE_START = 1,
  LAP_COMPLETE = 2,
  RACE_FINISH = 3,
  RESULTS = 4,
  LIGHTNING_STRIKE = 5,
  SWAP = 6,
}

export interface PlayerInput {
  accelerate: boolean;
  brake: boolean;
  steerLeft: boolean;
  steerRight: boolean;
  useItem: boolean;
  seq: number;
}

export interface CarState {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  velocityX: number;
  velocityZ: number;
  speed: number;
  steerAngle: number;
  drifting: boolean;
  velocityY: number;
  airborne: boolean;
}

export interface PlayerState {
  id: number;
  name: string;
  color: string;
  car: CarState;
  lap: number;
  checkpoint: number;
  position: number; // race position (1st, 2nd, etc)
  item: PowerUpType | null;
  shielded: boolean;
  spinningOut: boolean;
  lightningSlowed: boolean;
  boosting: boolean;
  finished: boolean;
  finishTime: number;
}

export interface GameState {
  players: PlayerState[];
  powerUps: PowerUpState[];
  missiles: MissileState[];
  oilSlicks: OilSlickState[];
  racePhase: 'lobby' | 'countdown' | 'racing' | 'results';
  countdownValue: number;
  raceTime: number;
}

export interface PowerUpState {
  id: number;
  x: number;
  z: number;
  active: boolean;
  type: PowerUpType;
}

export interface MissileState {
  id: number;
  x: number;
  z: number;
  rotationY: number;
  ownerId: number;
}

export interface OilSlickState {
  id: number;
  x: number;
  z: number;
  ownerId: number;
}

export const CAR_COLORS = [
  '#ff4444', // red
  '#4488ff', // blue
  '#44ff44', // green
  '#ffff44', // yellow
  '#ff44ff', // magenta
  '#44ffff', // cyan
  '#ff8844', // orange
  '#aa44ff', // purple
];

export const MAX_PLAYERS = 8;
export const LAPS_TO_WIN = 3;
export const TICK_RATE = 60;
export const BROADCAST_RATE = 20;

// Physics constants
export const MAX_SPEED = 30;
export const ACCELERATION = 18;
export const BRAKE_FORCE = 25;
export const FRICTION = 10;
export const STEER_SPEED = 4.5;
export const MAX_STEER = 0.6;
export const STEER_RETURN_SPEED = 7;
export const CAR_LENGTH = 2.0;
export const CAR_WIDTH = 1.0;
export const DRIFT_FACTOR = 0.96;
export const BOOST_SPEED_MULT = 1.6;
export const BOOST_DURATION = 2000; // ms
export const SPINOUT_DURATION = 1500; // ms
export const MISSILE_SPEED = 45;
export const POWERUP_RESPAWN_TIME = 10000; // ms
export const LIGHTNING_DURATION = 3000; // ms
export const SWAP_EFFECT_DURATION = 500; // ms
