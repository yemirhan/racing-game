import React from 'react';
import { useGameStore } from '../hooks/useGameState';
import { LAPS_TO_WIN, MAX_SPEED, PowerUpType } from '@shared/types';

const POWER_UP_NAMES: Record<number, string> = {
  [PowerUpType.BOOST]: 'BOOST',
  [PowerUpType.MISSILE]: 'MISSILE',
  [PowerUpType.SHIELD]: 'SHIELD',
  [PowerUpType.OIL_SLICK]: 'OIL',
  [PowerUpType.LIGHTNING]: 'BOLT',
  [PowerUpType.SWAP]: 'SWAP',
};

const POWER_UP_COLORS: Record<number, string> = {
  [PowerUpType.BOOST]: '#f59e0b',
  [PowerUpType.MISSILE]: '#ef4444',
  [PowerUpType.SHIELD]: '#3b82f6',
  [PowerUpType.OIL_SLICK]: '#8b5cf6',
  [PowerUpType.LIGHTNING]: '#facc15',
  [PowerUpType.SWAP]: '#a855f7',
};

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

function getOrdinal(n: number): string {
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0]);
}

export default function HUD() {
  const { players, localPlayerId, raceTime, spectatingId } = useGameStore();
  const localPlayer = players.find(p => p.id === localPlayerId);

  if (!localPlayer) return null;

  // Show spectated player's data when spectating
  const displayPlayer = spectatingId ? players.find(p => p.id === spectatingId) ?? localPlayer : localPlayer;
  const speedPercent = Math.abs(displayPlayer.car.speed) / MAX_SPEED * 100;

  return (
    <div className="fixed inset-0 pointer-events-none z-40">
      {/* Position */}
      <div className="absolute top-6 left-6">
        <div className="text-6xl font-black" style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.8)' }}>
          {getOrdinal(displayPlayer.position)}
        </div>
      </div>

      {/* Lap counter */}
      <div className="absolute top-6 right-6 text-right">
        <div className="text-sm text-gray-300 uppercase tracking-wider">Lap</div>
        <div className="text-4xl font-bold">
          {Math.min(displayPlayer.lap + 1, LAPS_TO_WIN)}/{LAPS_TO_WIN}
        </div>
      </div>

      {/* Timer */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2">
        <div className="text-2xl font-mono font-bold" style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.8)' }}>
          {formatTime(raceTime)}
        </div>
      </div>

      {/* Speed bar */}
      <div className="absolute bottom-8 left-8">
        <div className="text-sm text-gray-300 mb-1">SPEED</div>
        <div className="w-48 h-4 bg-gray-800/80 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-75"
            style={{
              width: `${Math.min(100, speedPercent)}%`,
              background: speedPercent > 80 ? 'linear-gradient(to right, #f59e0b, #ef4444)' : 'linear-gradient(to right, #22c55e, #3b82f6)',
            }}
          />
        </div>
        <div className="text-lg font-mono mt-1">
          {Math.round(Math.abs(displayPlayer.car.speed) * 10)} km/h
        </div>
      </div>

      {/* Item */}
      <div className="absolute bottom-8 right-8">
        {displayPlayer.item !== null ? (
          <div
            className="w-20 h-20 rounded-xl flex items-center justify-center border-2 text-sm font-bold"
            style={{
              borderColor: POWER_UP_COLORS[displayPlayer.item],
              backgroundColor: POWER_UP_COLORS[displayPlayer.item] + '33',
              color: POWER_UP_COLORS[displayPlayer.item],
            }}
          >
            {POWER_UP_NAMES[displayPlayer.item]}
            {!spectatingId && <div className="absolute -bottom-5 text-xs text-gray-400">SPACE</div>}
          </div>
        ) : (
          <div className="w-20 h-20 rounded-xl border-2 border-gray-700 flex items-center justify-center text-gray-600 text-xs">
            NO ITEM
          </div>
        )}
      </div>

      {/* All players standings */}
      <div className="absolute top-20 left-6">
        <div className="bg-black/50 rounded-lg px-3 py-2 min-w-[140px]">
          <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Standings</div>
          {[...players]
            .sort((a, b) => a.position - b.position)
            .map(player => {
              const isLocal = player.id === localPlayerId;
              return (
                <div
                  key={player.id}
                  className={`flex items-center gap-2 text-sm py-0.5 ${isLocal ? 'font-bold' : 'text-gray-300'}`}
                >
                  <span className="w-5 text-right text-gray-500">{getOrdinal(player.position)}</span>
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: player.color }}
                  />
                  <span className="truncate max-w-[70px]">{player.name}</span>
                  <span className={`ml-auto text-xs ${player.finished ? 'text-green-400' : 'text-gray-400'}`}>
                    {player.finished ? 'DONE' : `L${Math.min(player.lap + 1, LAPS_TO_WIN)}/${LAPS_TO_WIN}`}
                  </span>
                </div>
              );
            })}
        </div>
      </div>

      {/* Status effects */}
      <div className="absolute bottom-28 left-1/2 -translate-x-1/2 flex gap-2">
        {displayPlayer.boosting && (
          <div className="px-3 py-1 bg-yellow-500/30 text-yellow-400 rounded-full text-sm font-bold animate-pulse">
            BOOST!
          </div>
        )}
        {displayPlayer.shielded && (
          <div className="px-3 py-1 bg-blue-500/30 text-blue-400 rounded-full text-sm font-bold">
            SHIELDED
          </div>
        )}
        {displayPlayer.spinningOut && (
          <div className="px-3 py-1 bg-red-500/30 text-red-400 rounded-full text-sm font-bold animate-pulse">
            SPINNING!
          </div>
        )}
        {displayPlayer.lightningSlowed && (
          <div className="px-3 py-1 bg-yellow-500/30 text-yellow-400 rounded-full text-sm font-bold animate-pulse">
            SLOWED!
          </div>
        )}
      </div>
    </div>
  );
}
