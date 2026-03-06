import React, { useRef, useCallback, useEffect, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import Track from './Track';
import Car from './Car';
import { PowerUpBox, Missile, OilSlick } from './PowerUp';
import HUD from './HUD';
import Countdown from './Countdown';
import Minimap from './Minimap';
import Results from './Results';
import DriftSmoke from './DriftSmoke';
import SpeedLines from './SpeedLines';
import SparkEffect from './SparkEffect';
import Confetti from './Confetti';
import Spectators from './Spectators';
import Chat from './Chat';
import GameAudioEngine from '../audio/GameAudioEngine';
import { useGameStore } from '../hooks/useGameState';
import { useWebSocket } from '../hooks/useWebSocket';
import { useInput } from '../hooks/useInput';
import { MAX_SPEED } from '@shared/types';

function CameraFollow({ localPlayerId }: { localPlayerId: number | null }) {
  const { camera } = useThree();
  const players = useGameStore(s => s.players);
  const spectatingId = useGameStore(s => s.spectatingId);
  const smoothPos = useRef(new THREE.Vector3(0, 25, -95));
  const smoothLookAt = useRef(new THREE.Vector3(0, 0, -80));
  const shakeOffset = useRef(new THREE.Vector3());
  const shakeIntensity = useRef(0);

  useFrame((_, delta) => {
    const followId = spectatingId ?? localPlayerId;
    const followPlayer = players.find(p => p.id === followId);
    if (!followPlayer) return;

    const car = followPlayer.car;

    const camDist = 18;
    const camHeight = 12;
    const lookAheadDist = 8;

    const targetX = car.x - Math.sin(car.rotationY) * camDist;
    const targetZ = car.z - Math.cos(car.rotationY) * camDist;
    const targetY = camHeight;

    const lookX = car.x + Math.sin(car.rotationY) * lookAheadDist;
    const lookZ = car.z + Math.cos(car.rotationY) * lookAheadDist;

    const lerpFactor = Math.min(1, delta * 4);
    smoothPos.current.x += (targetX - smoothPos.current.x) * lerpFactor;
    smoothPos.current.y += (targetY - smoothPos.current.y) * lerpFactor;
    smoothPos.current.z += (targetZ - smoothPos.current.z) * lerpFactor;

    smoothLookAt.current.x += (lookX - smoothLookAt.current.x) * lerpFactor;
    smoothLookAt.current.y += (0 - smoothLookAt.current.y) * lerpFactor;
    smoothLookAt.current.z += (lookZ - smoothLookAt.current.z) * lerpFactor;

    // Screen shake decay
    shakeIntensity.current *= Math.max(0, 1 - delta * 8);

    // Trigger shake on spin-out or being hit
    if (followPlayer.spinningOut && shakeIntensity.current < 0.3) {
      shakeIntensity.current = 0.8;
    }

    // Apply shake
    if (shakeIntensity.current > 0.01) {
      shakeOffset.current.set(
        (Math.random() - 0.5) * shakeIntensity.current * 2,
        (Math.random() - 0.5) * shakeIntensity.current * 1,
        (Math.random() - 0.5) * shakeIntensity.current * 2,
      );
    } else {
      shakeOffset.current.set(0, 0, 0);
    }

    camera.position.copy(smoothPos.current).add(shakeOffset.current);
    camera.lookAt(smoothLookAt.current);

    // Boost FOV zoom
    const targetFov = followPlayer.boosting ? 75 : 60;
    const cam = camera as THREE.PerspectiveCamera;
    if (Math.abs(cam.fov - targetFov) > 0.1) {
      cam.fov += (targetFov - cam.fov) * Math.min(1, delta * 5);
      cam.updateProjectionMatrix();
    }
  });

  return null;
}

// Updates audio engine with game state each frame
function AudioUpdater({ engine }: { engine: GameAudioEngine }) {
  const players = useGameStore(s => s.players);
  const localPlayerId = useGameStore(s => s.localPlayerId);
  const spectatingId = useGameStore(s => s.spectatingId);

  useFrame(() => {
    const followId = spectatingId ?? localPlayerId;
    const player = players.find(p => p.id === followId);
    if (player) {
      engine.updateEngineSpeed(Math.abs(player.car.speed));
    }
  });

  return null;
}

function GameScene() {
  const players = useGameStore(s => s.players);
  const powerUps = useGameStore(s => s.powerUps);
  const missiles = useGameStore(s => s.missiles);
  const oilSlicks = useGameStore(s => s.oilSlicks);
  const localPlayerId = useGameStore(s => s.localPlayerId);
  const sparks = useGameStore(s => s.sparks);
  const racePhase = useGameStore(s => s.racePhase);

  // Check if any player just finished (for confetti)
  const anyFinished = players.some(p => p.finished);
  const activeTrack = useGameStore(s => s.activeTrack);
  const finishLinePos = activeTrack?.checkpoints?.[0]?.point ?? activeTrack?.points?.[0] ?? { x: 0, z: -80 };

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.5} color="#ffeedd" />
      <directionalLight
        position={[80, 120, 30]}
        intensity={1.5}
        color="#fff5e6"
        castShadow
        shadow-bias={-0.001}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={400}
        shadow-camera-left={-200}
        shadow-camera-right={200}
        shadow-camera-top={200}
        shadow-camera-bottom={-200}
      />
      <hemisphereLight args={['#b4d4ff', '#3a7a2a', 0.4]} />
      {/* Blue fill light from opposite side */}
      <directionalLight position={[-60, 40, -80]} intensity={0.3} color="#aaccff" />

      {/* Fog */}
      <fog attach="fog" args={['#1e1e3a', 80, 350]} />

      {/* Sky color */}
      <color attach="background" args={['#1b1b35']} />

      <Track />
      <Spectators />

      {/* Cars */}
      {players.map(player => (
        <Car
          key={player.id}
          player={player}
          isLocal={player.id === localPlayerId}
        />
      ))}

      {/* Power-ups */}
      {powerUps.map(pu => (
        <PowerUpBox key={pu.id} powerUp={pu} />
      ))}

      {/* Missiles */}
      {missiles.map(m => (
        <Missile key={m.id} missile={m} />
      ))}

      {/* Oil slicks */}
      {oilSlicks.map(s => (
        <OilSlick key={s.id} slick={s} />
      ))}

      {/* Visual effects */}
      <DriftSmoke players={players} localPlayerId={localPlayerId} />
      <SparkEffect sparks={sparks} />
      <Confetti active={anyFinished && racePhase === 'racing'} position={finishLinePos} />

      <CameraFollow localPlayerId={localPlayerId} />
    </>
  );
}

function SpectatorOverlay() {
  const spectatingId = useGameStore(s => s.spectatingId);
  const players = useGameStore(s => s.players);
  const cycleSpectate = useGameStore(s => s.cycleSpectate);

  const spectatedPlayer = players.find(p => p.id === spectatingId);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'ArrowLeft' || e.key === 'q') cycleSpectate(-1);
      if (e.key === 'ArrowRight' || e.key === 'e') cycleSpectate(1);
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [cycleSpectate]);

  if (!spectatedPlayer) return null;

  return (
    <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 pointer-events-none mt-32">
      <div className="bg-black/60 backdrop-blur-sm rounded-xl px-6 py-3 flex items-center gap-3">
        <span className="text-gray-400 text-sm">SPECTATING</span>
        <div
          className="w-3 h-3 rounded-full"
          style={{ backgroundColor: spectatedPlayer.color }}
        />
        <span className="font-bold text-lg">{spectatedPlayer.name}</span>
        <span className="text-gray-500 text-xs ml-2">Q / E to switch</span>
      </div>
    </div>
  );
}

export default function Game() {
  const racePhase = useGameStore(s => s.racePhase);
  const spectatingId = useGameStore(s => s.spectatingId);
  const lightningFlash = useGameStore(s => s.lightningFlash);
  const swapFlash = useGameStore(s => s.swapFlash);
  const players = useGameStore(s => s.players);
  const localPlayerId = useGameStore(s => s.localPlayerId);
  const missiles = useGameStore(s => s.missiles);
  const countdown = useGameStore(s => s.countdown);
  const addSpark = useGameStore(s => s.addSpark);
  const { sendInput, startRace } = useWebSocket();

  // Audio engine
  const audioRef = useRef<GameAudioEngine | null>(null);
  const audioInitialized = useRef(false);

  // Initialize audio on first user interaction
  useEffect(() => {
    function initAudio() {
      if (audioInitialized.current) return;
      audioInitialized.current = true;
      const engine = new GameAudioEngine();
      engine.init();
      engine.setVolume(0.3);
      audioRef.current = engine;
    }
    window.addEventListener('keydown', initAudio, { once: true });
    window.addEventListener('click', initAudio, { once: true });
    return () => {
      window.removeEventListener('keydown', initAudio);
      window.removeEventListener('click', initAudio);
      audioRef.current?.dispose();
    };
  }, []);

  // Track previous state for detecting changes
  const prevState = useRef<{
    missiles: number[];
    items: Map<number, number | null>;
    laps: Map<number, number>;
    boosting: Map<number, boolean>;
    shielded: Map<number, boolean>;
    spinning: Map<number, boolean>;
    drifting: boolean;
    speeds: Map<number, number>;
  }>({
    missiles: [],
    items: new Map(),
    laps: new Map(),
    boosting: new Map(),
    shielded: new Map(),
    spinning: new Map(),
    drifting: false,
    speeds: new Map(),
  });

  // Audio triggers based on state changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const prev = prevState.current;
    const localPlayer = players.find(p => p.id === localPlayerId);

    // Missile launch/explosion detection
    const currentMissileIds = missiles.map(m => m.id);
    const newMissiles = currentMissileIds.filter(id => !prev.missiles.includes(id));
    const removedMissiles = prev.missiles.filter(id => !currentMissileIds.includes(id));

    for (const _id of newMissiles) {
      audio.playMissileLaunch();
    }
    for (const id of removedMissiles) {
      audio.playExplosion();
      // Find where the missile was for spark effect
      // We can't know exact position after removal, use last known
    }

    // Per-player state change detection
    for (const player of players) {
      const pid = player.id;

      // Item pickup
      const prevItem = prev.items.get(pid);
      if (player.item !== null && (prevItem === null || prevItem === undefined)) {
        audio.playItemPickup();
      }

      // Lap complete
      const prevLap = prev.laps.get(pid) ?? 0;
      if (player.lap > prevLap && prevLap > 0) {
        audio.playLapComplete();
      }

      // Boost started
      if (player.boosting && !prev.boosting.get(pid)) {
        audio.playBoost();
      }

      // Shield activated
      if (player.shielded && !prev.shielded.get(pid)) {
        audio.playShieldActivate();
      }

      // Spin out started
      if (player.spinningOut && !prev.spinning.get(pid)) {
        audio.playSpinOut();
        // Add spark at player position
        addSpark(player.car.x, player.car.z);
      }

      // Collision detection (sudden speed change)
      const prevSpeed = prev.speeds.get(pid) ?? 0;
      if (prevSpeed > 10 && player.car.speed < prevSpeed * 0.7 && !player.spinningOut) {
        audio.playCollision();
        addSpark(player.car.x, player.car.z);
      }

      prev.items.set(pid, player.item);
      prev.laps.set(pid, player.lap);
      prev.boosting.set(pid, player.boosting);
      prev.shielded.set(pid, player.shielded);
      prev.spinning.set(pid, player.spinningOut);
      prev.speeds.set(pid, player.car.speed);
    }

    // Drift sound
    if (localPlayer?.car.drifting && !prev.drifting) {
      audio.startDrift();
    } else if (!localPlayer?.car.drifting && prev.drifting) {
      audio.stopDrift();
    }
    prev.drifting = localPlayer?.car.drifting ?? false;

    prev.missiles = currentMissileIds;
  }, [players, missiles, localPlayerId, addSpark]);

  // Countdown beeps
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (countdown > 0) {
      audio.playCountdownBeep(countdown);
    }
  }, [countdown]);

  // GO beep + background music
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (racePhase === 'racing') {
      audio.playCountdownBeep(0);
      audio.startMusic();
    } else if (racePhase === 'lobby' || racePhase === 'results') {
      audio.stopMusic();
    }
  }, [racePhase]);

  // Lightning/swap audio
  useEffect(() => {
    if (lightningFlash) audioRef.current?.playLightningStrike();
  }, [lightningFlash]);

  useEffect(() => {
    if (swapFlash) audioRef.current?.playSwap();
  }, [swapFlash]);

  const handleInput = useCallback((input: any) => {
    sendInput(input);
  }, [sendInput]);

  useInput(handleInput, racePhase === 'racing' || racePhase === 'countdown');

  // Get local player speed for speed lines
  const localPlayer = players.find(p => p.id === (spectatingId ?? localPlayerId));
  const currentSpeed = Math.abs(localPlayer?.car.speed ?? 0);

  return (
    <div className="w-full h-full relative">
      <Canvas
        shadows
        camera={{ fov: 60, near: 0.1, far: 500, position: [0, 25, -95] }}
        gl={{ antialias: true }}
      >
        <Suspense fallback={null}>
          <GameScene />
          {audioRef.current && <AudioUpdater engine={audioRef.current} />}
        </Suspense>
      </Canvas>

      <HUD />
      <Countdown />
      <Minimap />
      <SpeedLines speed={currentSpeed} maxSpeed={MAX_SPEED} />
      {spectatingId !== null && <SpectatorOverlay />}
      <Chat />
      {racePhase === 'results' && <Results />}

      {/* Lightning flash overlay */}
      {lightningFlash && (
        <div
          className="fixed inset-0 z-50 pointer-events-none"
          style={{ backgroundColor: 'rgba(250, 204, 21, 0.4)' }}
        />
      )}

      {/* Swap flash overlay */}
      {swapFlash && (
        <div
          className="fixed inset-0 z-50 pointer-events-none"
          style={{ backgroundColor: 'rgba(168, 85, 247, 0.35)' }}
        />
      )}
    </div>
  );
}
