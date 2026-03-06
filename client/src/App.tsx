import React, { useState } from 'react';
import Lobby from './components/Lobby';
import Game from './components/Game';
import TrackEditor from './components/TrackEditor';
import { useGameStore } from './hooks/useGameState';
import { useWebSocket } from './hooks/useWebSocket';

export default function App() {
  const racePhase = useGameStore(s => s.racePhase);
  const { startRace, setName, selectTrack } = useWebSocket();
  const [screen, setScreen] = useState<'lobby' | 'editor'>('lobby');

  if (racePhase === 'lobby' && screen === 'editor') {
    return (
      <TrackEditor
        onBack={() => setScreen('lobby')}
        onSelectTrack={selectTrack}
      />
    );
  }

  if (racePhase === 'lobby') {
    return (
      <Lobby
        onStartRace={startRace}
        onSetName={setName}
        onOpenEditor={() => setScreen('editor')}
        onSelectTrack={selectTrack}
      />
    );
  }

  return <Game />;
}
