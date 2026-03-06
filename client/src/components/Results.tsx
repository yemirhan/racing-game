import React, { useState, useEffect } from 'react';
import { useGameStore } from '../hooks/useGameState';

const LOBBY_RETURN_SECONDS = 10;

export default function Results() {
  const { results } = useGameStore();
  const [secondsLeft, setSecondsLeft] = useState(LOBBY_RETURN_SECONDS);

  useEffect(() => {
    setSecondsLeft(LOBBY_RETURN_SECONDS);
    const interval = setInterval(() => {
      setSecondsLeft(s => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50 bg-black/70 backdrop-blur-sm">
      <div className="bg-gray-900/90 rounded-2xl p-8 w-full max-w-md border border-gray-700/50">
        <h2 className="text-4xl font-black text-center mb-8 bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">
          RACE RESULTS
        </h2>
        <div className="space-y-3">
          {results.map((result, i) => (
            <div
              key={result.id}
              className={`flex items-center gap-4 px-4 py-3 rounded-lg ${
                i === 0 ? 'bg-yellow-500/20 border border-yellow-500/30' :
                i === 1 ? 'bg-gray-400/10 border border-gray-400/20' :
                i === 2 ? 'bg-orange-700/10 border border-orange-700/20' :
                'bg-gray-800/40'
              }`}
            >
              <span className="text-2xl font-black w-10 text-center">
                {i === 0 ? '1st' : i === 1 ? '2nd' : i === 2 ? '3rd' : `${i + 1}th`}
              </span>
              <div
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: result.color }}
              />
              <span className="font-medium flex-1">{result.name}</span>
            </div>
          ))}
        </div>
        <p className="text-gray-500 text-sm text-center mt-6">
          Returning to lobby in {secondsLeft}s
        </p>
      </div>
    </div>
  );
}
