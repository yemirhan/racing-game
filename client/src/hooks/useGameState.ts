import { create } from 'zustand';
import type { GameState, PlayerState, PowerUpState, MissileState, OilSlickState, TrackData } from '@shared/types';

interface LobbyPlayer {
  id: number;
  name: string;
  color: string;
}

interface ResultEntry {
  id: number;
  name: string;
  color: string;
  position: number;
}

interface ChatMessage {
  id: number;
  playerId: number;
  name: string;
  color: string;
  text: string;
  time: number;
}

interface GameStore {
  connected: boolean;
  localPlayerId: number | null;
  racePhase: 'lobby' | 'countdown' | 'racing' | 'results';
  countdown: number;
  lobbyPlayers: LobbyPlayer[];
  hostId: number | null;
  results: ResultEntry[];
  spectatingId: number | null;
  chatMessages: ChatMessage[];
  activeTrack: TrackData | null;
  trackName: string;

  // Game state from server
  players: PlayerState[];
  powerUps: PowerUpState[];
  missiles: MissileState[];
  oilSlicks: OilSlickState[];
  raceTime: number;

  // Transient visual state
  lightningFlash: boolean;
  swapFlash: boolean;
  sparks: Array<{ x: number; z: number; time: number }>;

  // Actions
  setConnected: (connected: boolean) => void;
  setLocalPlayerId: (id: number) => void;
  setLobbyPlayers: (players: LobbyPlayer[], hostId: number, trackName?: string) => void;
  setActiveTrack: (track: TrackData) => void;
  updateGameState: (state: GameState) => void;
  setRacePhase: (phase: GameStore['racePhase']) => void;
  setCountdown: (value: number) => void;
  setResults: (results: ResultEntry[]) => void;
  setSpectatingId: (id: number | null) => void;
  cycleSpectate: (direction: 1 | -1) => void;
  triggerLightningFlash: () => void;
  triggerSwapFlash: () => void;
  addSpark: (x: number, z: number) => void;
  addChatMessage: (msg: ChatMessage) => void;
}

export const useGameStore = create<GameStore>((set) => ({
  connected: false,
  localPlayerId: null,
  racePhase: 'lobby',
  countdown: 0,
  lobbyPlayers: [],
  hostId: null,
  results: [],
  spectatingId: null,
  chatMessages: [],
  activeTrack: null,
  trackName: 'Default',
  players: [],
  powerUps: [],
  missiles: [],
  oilSlicks: [],
  raceTime: 0,
  lightningFlash: false,
  swapFlash: false,
  sparks: [],

  setConnected: (connected) => set({ connected }),
  setLocalPlayerId: (id) => set({ localPlayerId: id }),
  setLobbyPlayers: (players, hostId, trackName) => set((prev) => ({
    lobbyPlayers: players,
    hostId,
    trackName: trackName ?? prev.trackName,
  })),
  setActiveTrack: (track) => set({ activeTrack: track, trackName: track.name }),
  updateGameState: (state) => set((prev) => {
    const localPlayer = state.players.find(p => p.id === prev.localPlayerId);
    const isSpectating = localPlayer?.finished && state.players.length > 1;

    let spectatingId = prev.spectatingId;
    if (isSpectating) {
      // Auto-pick a spectate target if we don't have one or our target finished
      const currentTarget = state.players.find(p => p.id === spectatingId);
      if (!spectatingId || !currentTarget || currentTarget.finished) {
        const unfinished = state.players.find(p => !p.finished && p.id !== prev.localPlayerId);
        spectatingId = unfinished?.id ?? state.players.find(p => p.id !== prev.localPlayerId)?.id ?? null;
      }
    } else {
      spectatingId = null;
    }

    return {
      players: state.players,
      powerUps: state.powerUps,
      missiles: state.missiles,
      oilSlicks: state.oilSlicks,
      raceTime: state.raceTime,
      racePhase: state.racePhase,
      spectatingId,
    };
  }),
  setRacePhase: (phase) => set({ racePhase: phase, spectatingId: null }),
  setCountdown: (value) => set({ countdown: value }),
  setResults: (results) => set({ results }),
  setSpectatingId: (id) => set({ spectatingId: id }),
  cycleSpectate: (direction) => set((state) => {
    const others = state.players.filter(p => p.id !== state.localPlayerId);
    if (others.length === 0) return {};
    const currentIdx = others.findIndex(p => p.id === state.spectatingId);
    const nextIdx = (currentIdx + direction + others.length) % others.length;
    return { spectatingId: others[nextIdx].id };
  }),
  triggerLightningFlash: () => {
    set({ lightningFlash: true });
    setTimeout(() => set({ lightningFlash: false }), 300);
  },
  triggerSwapFlash: () => {
    set({ swapFlash: true });
    setTimeout(() => set({ swapFlash: false }), 400);
  },
  addSpark: (x, z) => set((state) => ({
    sparks: [...state.sparks.filter(s => Date.now() - s.time < 500), { x, z, time: Date.now() }],
  })),
  addChatMessage: (msg) => set((state) => ({
    chatMessages: [...state.chatMessages.slice(-49), msg],
  })),
}));
