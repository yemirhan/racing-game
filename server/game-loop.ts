import type { Room } from './rooms';
import { getRoom, resetForRace } from './rooms';
import { updateCarPhysics, resolveCarCollision } from './physics';
import { checkPowerUpPickup, useItem, updateMissiles, checkOilSlicks } from './power-ups';
import { getActiveTrack, getActiveSplinePoints } from './track';
import { LAPS_TO_WIN, TICK_RATE, BROADCAST_RATE, MessageType, RaceEventType } from '../shared/types';
import type { GameState } from '../shared/types';

let gameLoopInterval: ReturnType<typeof setInterval> | null = null;
let broadcastInterval: ReturnType<typeof setInterval> | null = null;

export function startGameLoop(): void {
  if (gameLoopInterval) return;

  const dt = 1 / TICK_RATE;

  gameLoopInterval = setInterval(() => {
    try {
      const room = getRoom();
      if (!room) return;
      if (room.gameState.racePhase !== 'racing') return;

      room.gameState.raceTime += dt * 1000;

      const players = Array.from(room.players.values());

      // Update each player's car physics
      for (const p of players) {
        if (p.state.finished) continue;

        // Handle item usage
        if (p.input.useItem && p.state.item !== null) {
          const itemResult = useItem(p.state, room.missiles, room.oilSlicks, players.map(pp => pp.state));
          p.input.useItem = false;

          if (itemResult && itemResult.type === 'lightning') {
            const broadcast = (data: any) => {
              const str = JSON.stringify(data);
              for (const [, pl] of room.players) {
                try { pl.ws.send(str); } catch (e) {}
              }
            };
            broadcast({ type: MessageType.RACE_EVENT, data: { event: 'lightning_strike', affectedIds: itemResult.affectedIds } });
          } else if (itemResult && itemResult.type === 'swap') {
            const broadcast = (data: any) => {
              const str = JSON.stringify(data);
              for (const [, pl] of room.players) {
                try { pl.ws.send(str); } catch (e) {}
              }
            };
            broadcast({ type: MessageType.RACE_EVENT, data: { event: 'swap', playerId: p.state.id, targetId: itemResult.targetId } });
          }
        }

        updateCarPhysics(p.state, p.input, dt, getActiveSplinePoints());
        checkPowerUpPickup(p.state, room.powerUps);
      }

      // Car-to-car collisions
      for (let i = 0; i < players.length; i++) {
        for (let j = i + 1; j < players.length; j++) {
          resolveCarCollision(players[i].state, players[j].state);
        }
      }

      // Update missiles
      const allStates = players.map(p => p.state);
      updateMissiles(room.missiles, allStates, dt);

      // Check oil slicks
      checkOilSlicks(allStates, room.oilSlicks);

      // Checkpoint / lap tracking
      for (const p of players) {
        if (p.state.finished) continue;
        checkCheckpoints(p.state);
      }

      // Calculate positions
      calculatePositions(players.map(p => p.state));

      // Check race finish
      const allFinished = players.every(p => p.state.finished);
      if (allFinished && players.length > 0) {
        endRace(room);
      }
    } catch (err) {
      console.error('Game loop tick error:', err);
    }
  }, 1000 / TICK_RATE);

  // Broadcast state at lower rate
  broadcastInterval = setInterval(() => {
    const room = getRoom();
    if (!room) return;

    const state = buildGameState(room);
    const msg = JSON.stringify({ type: MessageType.STATE, data: state });

    for (const [, p] of room.players) {
      try {
        p.ws.send(msg);
      } catch (e) { /* ignore closed connections */ }
    }
  }, 1000 / BROADCAST_RATE);
}

function checkCheckpoints(state: import('../shared/types').PlayerState): void {
  const track = getActiveTrack();
  const numCheckpoints = track.checkpoints.length;
  const nextCheckpoint = (state.checkpoint + 1) % numCheckpoints;
  const cp = track.checkpoints[nextCheckpoint];
  const dx = state.car.x - cp.point.x;
  const dz = state.car.z - cp.point.z;
  const dist = Math.sqrt(dx * dx + dz * dz);

  if (dist < 15) { // checkpoint radius
    if (nextCheckpoint === 0 && state.checkpoint === numCheckpoints - 1) {
      // Crossed finish line
      state.lap++;
      if (state.lap >= LAPS_TO_WIN) {
        state.finished = true;
        state.finishTime = Date.now();
      }
    }
    state.checkpoint = nextCheckpoint;
  }
}

function calculatePositions(states: import('../shared/types').PlayerState[]): void {
  const track = getActiveTrack();
  const numCheckpoints = track.checkpoints.length;
  const sorted = [...states].sort((a, b) => {
    if (a.finished && !b.finished) return -1;
    if (!a.finished && b.finished) return 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.lap !== b.lap) return b.lap - a.lap;
    if (a.checkpoint !== b.checkpoint) return b.checkpoint - a.checkpoint;
    // Same lap/checkpoint - compare distance to next checkpoint
    const nextA = (a.checkpoint + 1) % numCheckpoints;
    const cpA = track.checkpoints[nextA];
    const distA = Math.sqrt((a.car.x - cpA.point.x) ** 2 + (a.car.z - cpA.point.z) ** 2);
    const distB = Math.sqrt((b.car.x - cpA.point.x) ** 2 + (b.car.z - cpA.point.z) ** 2);
    return distA - distB;
  });

  sorted.forEach((s, i) => { s.position = i + 1; });
}

function buildGameState(room: Room): GameState {
  return {
    players: Array.from(room.players.values()).map(p => p.state),
    powerUps: room.powerUps,
    missiles: room.missiles,
    oilSlicks: room.oilSlicks,
    racePhase: room.gameState.racePhase,
    countdownValue: room.gameState.countdownValue,
    raceTime: room.gameState.raceTime,
  };
}

export function startCountdown(room: Room): void {
  resetForRace();
  room.gameState.racePhase = 'countdown';
  room.gameState.countdownValue = 3;

  const broadcast = (msg: any) => {
    const str = JSON.stringify(msg);
    for (const [, p] of room.players) {
      try { p.ws.send(str); } catch (e) { }
    }
  };

  broadcast({ type: MessageType.RACE_EVENT, data: { event: 'countdown', value: 3 } });

  setTimeout(() => {
    room.gameState.countdownValue = 2;
    broadcast({ type: MessageType.RACE_EVENT, data: { event: 'countdown', value: 2 } });
  }, 1000);

  setTimeout(() => {
    room.gameState.countdownValue = 1;
    broadcast({ type: MessageType.RACE_EVENT, data: { event: 'countdown', value: 1 } });
  }, 2000);

  setTimeout(() => {
    room.gameState.racePhase = 'racing';
    room.gameState.raceTime = 0;
    room.raceStartTime = Date.now();
    broadcast({ type: MessageType.RACE_EVENT, data: { event: 'go' } });
    startGameLoop();
  }, 3000);
}

function endRace(room: Room): void {
  room.gameState.racePhase = 'results';

  const results = Array.from(room.players.values())
    .map(p => p.state)
    .sort((a, b) => a.position - b.position)
    .map(p => ({ id: p.id, name: p.name, color: p.color, position: p.position }));

  const msg = JSON.stringify({
    type: MessageType.RACE_EVENT,
    data: { event: 'results', results },
  });

  for (const [, p] of room.players) {
    try { p.ws.send(msg); } catch (e) { }
  }

  // Back to lobby after 10 seconds
  setTimeout(() => {
    if (room.gameState.racePhase === 'results') {
      room.gameState.racePhase = 'lobby';
      const lobbyMsg = JSON.stringify({
        type: MessageType.LOBBY,
        data: { players: Array.from(room.players.values()).map(p => ({ id: p.state.id, name: p.state.name, color: p.state.color })) },
      });
      for (const [, p] of room.players) {
        try { p.ws.send(lobbyMsg); } catch (e) { }
      }
    }
  }, 10000);
}

export function broadcastLobby(room: Room): void {
  const data = {
    type: MessageType.LOBBY,
    data: {
      players: Array.from(room.players.values()).map(p => ({
        id: p.state.id,
        name: p.state.name,
        color: p.state.color,
      })),
      hostId: room.hostId,
      trackName: getActiveTrack().name,
    },
  };
  const msg = JSON.stringify(data);
  for (const [, p] of room.players) {
    try { p.ws.send(msg); } catch (e) { }
  }
}
