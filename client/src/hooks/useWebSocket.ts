import { useEffect, useRef, useCallback } from 'react';
import { useGameStore } from './useGameState';
import { MessageType } from '@shared/types';
import type { PlayerInput, GameState } from '@shared/types';

// Singleton WS ref to prevent duplicate connections
let globalWs: WebSocket | null = null;
let connectionCount = 0;

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const {
    setConnected,
    setLocalPlayerId,
    setLobbyPlayers,
    updateGameState,
    setRacePhase,
    setCountdown,
    setResults,
    triggerLightningFlash,
    triggerSwapFlash,
    addChatMessage,
    setActiveTrack,
  } = useGameStore();

  useEffect(() => {
    connectionCount++;
    if (globalWs && globalWs.readyState !== WebSocket.CLOSED) {
      wsRef.current = globalWs;
      return () => { connectionCount--; };
    }

    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${protocol}://${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    globalWs = ws;
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
    };

    ws.onclose = () => {
      setConnected(false);
      globalWs = null;
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);

        switch (msg.type) {
          case MessageType.JOIN:
            setLocalPlayerId(msg.data.id);
            break;

          case MessageType.LOBBY:
            setLobbyPlayers(msg.data.players, msg.data.hostId, msg.data.trackName);
            setRacePhase('lobby');
            break;

          case MessageType.TRACK_DATA:
            setActiveTrack(msg.data);
            break;

          case MessageType.STATE:
            updateGameState(msg.data as GameState);
            break;

          case MessageType.RACE_EVENT:
            if (msg.data.event === 'countdown') {
              setRacePhase('countdown');
              setCountdown(msg.data.value);
            } else if (msg.data.event === 'go') {
              setRacePhase('racing');
              setCountdown(0);
            } else if (msg.data.event === 'results') {
              setRacePhase('results');
              setResults(msg.data.results);
            } else if (msg.data.event === 'lightning_strike') {
              const localId = useGameStore.getState().localPlayerId;
              if (msg.data.affectedIds?.includes(localId)) {
                triggerLightningFlash();
              }
            } else if (msg.data.event === 'swap') {
              const localId = useGameStore.getState().localPlayerId;
              if (msg.data.playerId === localId || msg.data.targetId === localId) {
                triggerSwapFlash();
              }
            }
            break;

          case MessageType.CHAT:
            addChatMessage(msg.data);
            break;
        }
      } catch (e) {
        console.error('Failed to parse message:', e);
      }
    };

    return () => {
      connectionCount--;
      if (connectionCount <= 0) {
        ws.close();
        globalWs = null;
      }
    };
  }, []);

  const sendInput = useCallback((input: PlayerInput) => {
    const ws = wsRef.current || globalWs;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: MessageType.INPUT, data: input }));
    }
  }, []);

  const startRace = useCallback(() => {
    const ws = wsRef.current || globalWs;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: MessageType.START_RACE }));
    }
  }, []);

  const setName = useCallback((name: string) => {
    const ws = wsRef.current || globalWs;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: MessageType.SET_NAME, data: { name } }));
    }
  }, []);

  const sendChat = useCallback((text: string) => {
    const ws = wsRef.current || globalWs;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: MessageType.CHAT, data: { text } }));
    }
  }, []);

  const selectTrack = useCallback((name: string) => {
    const ws = wsRef.current || globalWs;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: MessageType.SELECT_TRACK, data: { name } }));
    }
  }, []);

  return { sendInput, startRace, setName, sendChat, selectTrack };
}
