import React, { useEffect, useState } from 'react';
import { useGameStore } from '../hooks/useGameState';

export default function Countdown() {
  const { countdown, racePhase } = useGameStore();
  const [showGo, setShowGo] = useState(false);

  useEffect(() => {
    if (racePhase === 'racing' && countdown === 0) {
      setShowGo(true);
      const timer = setTimeout(() => setShowGo(false), 1000);
      return () => clearTimeout(timer);
    }
  }, [racePhase, countdown]);

  if (racePhase !== 'countdown' && !showGo) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-50">
      <div className="text-center animate-bounce">
        {racePhase === 'countdown' && countdown > 0 && (
          <span
            className="text-9xl font-black"
            style={{
              color: countdown === 3 ? '#ef4444' : countdown === 2 ? '#eab308' : '#22c55e',
              textShadow: '0 0 40px currentColor',
            }}
          >
            {countdown}
          </span>
        )}
        {showGo && (
          <span
            className="text-9xl font-black text-green-400"
            style={{ textShadow: '0 0 40px #22c55e' }}
          >
            GO!
          </span>
        )}
      </div>
    </div>
  );
}
