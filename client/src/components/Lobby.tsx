import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useGameStore } from '../hooks/useGameState';
import Chat from './Chat';

// --- 8-BIT MUSIC ENGINE (Web Audio API) ---
class ChiptuneEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private intervalId: number | null = null;
  private playing = false;

  // Catchy racing lobby melody - notes as [freq, duration, delay]
  private melody: [number, number, number][] = [
    // Bar 1 - energetic intro
    [523.25, 0.12, 0],    // C5
    [659.25, 0.12, 0.15], // E5
    [783.99, 0.12, 0.30], // G5
    [1046.5, 0.25, 0.45], // C6
    [783.99, 0.12, 0.75], // G5
    [659.25, 0.12, 0.90], // E5
    // Bar 2
    [698.46, 0.12, 1.05], // F5
    [880.00, 0.12, 1.20], // A5
    [1046.5, 0.12, 1.35], // C6
    [1174.7, 0.25, 1.50], // D6
    [1046.5, 0.12, 1.80], // C6
    [880.00, 0.12, 1.95], // A5
    // Bar 3 - variation
    [783.99, 0.12, 2.10], // G5
    [987.77, 0.12, 2.25], // B5
    [1174.7, 0.12, 2.40], // D6
    [1318.5, 0.25, 2.55], // E6
    [1174.7, 0.12, 2.85], // D6
    [987.77, 0.12, 3.00], // B5
    // Bar 4 - resolution
    [1046.5, 0.35, 3.15], // C6 (long)
    [783.99, 0.12, 3.55], // G5
    [523.25, 0.35, 3.70], // C5 (long)
  ];

  // Bass line
  private bass: [number, number, number][] = [
    [130.81, 0.3, 0],     // C3
    [130.81, 0.15, 0.45], // C3
    [174.61, 0.3, 1.05],  // F3
    [174.61, 0.15, 1.50], // F3
    [196.00, 0.3, 2.10],  // G3
    [196.00, 0.15, 2.55], // G3
    [130.81, 0.5, 3.15],  // C3
  ];

  start() {
    if (this.playing) return;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.15;
    this.masterGain.connect(this.ctx.destination);
    this.playing = true;
    this.playLoop();
  }

  private playLoop() {
    if (!this.ctx || !this.masterGain || !this.playing) return;
    const loopDuration = 4.2; // seconds per loop

    const playNotes = () => {
      if (!this.ctx || !this.masterGain || !this.playing) return;
      const now = this.ctx.currentTime;

      // Melody - square wave
      for (const [freq, dur, delay] of this.melody) {
        this.playNote(freq, dur, now + delay, 'square', 0.12);
      }
      // Bass - triangle wave
      for (const [freq, dur, delay] of this.bass) {
        this.playNote(freq, dur, now + delay, 'triangle', 0.18);
      }
      // Hi-hat noise rhythm
      for (let i = 0; i < 16; i++) {
        this.playNoise(now + i * (loopDuration / 16), 0.03, 0.04);
      }
      // Kick on beats
      for (let i = 0; i < 4; i++) {
        this.playKick(now + i * (loopDuration / 4));
      }
    };

    playNotes();
    this.intervalId = window.setInterval(playNotes, loopDuration * 1000);
  }

  private playNote(freq: number, duration: number, startTime: number, type: OscillatorType, vol: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playNoise(startTime: number, duration: number, vol: number) {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'highpass';
    bandpass.frequency.value = 7000;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    source.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(this.masterGain!);
    source.start(startTime);
    source.stop(startTime + duration + 0.01);
  }

  private playKick(startTime: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(150, startTime);
    osc.frequency.exponentialRampToValueAtTime(30, startTime + 0.1);
    gain.gain.setValueAtTime(0.25, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.2);
  }

  playExplosion() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Noise burst
    const bufferSize = this.ctx.sampleRate * 0.4;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    // Pitch drop
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(20, now + 0.3);
    oscGain.gain.setValueAtTime(0.3, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    source.connect(gain);
    gain.connect(this.masterGain);
    source.start(now);
    source.stop(now + 0.5);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  stop() {
    this.playing = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }

  setVolume(v: number) {
    if (this.masterGain) this.masterGain.gain.value = v;
  }
}

// --- EXPLOSION PARTICLE SYSTEM ---
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Explosion {
  x: number;
  y: number;
  particles: Particle[];
  flash: number;
}

const EXPLOSION_COLORS = ['#ff4444', '#ff8844', '#ffff44', '#ffaa00', '#ff0000', '#ffffff'];

function createExplosion(x: number, y: number): Explosion {
  const particles: Particle[] = [];
  const count = 20 + Math.floor(Math.random() * 15);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 4;
    const life = 20 + Math.random() * 30;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      maxLife: life,
      color: EXPLOSION_COLORS[Math.floor(Math.random() * EXPLOSION_COLORS.length)],
      size: 2 + Math.floor(Math.random() * 4),
    });
  }
  return { x, y, particles, flash: 6 };
}

// --- STARFIELD ---
interface Star {
  x: number;
  y: number;
  speed: number;
  brightness: number;
}

function createStars(count: number, w: number, h: number): Star[] {
  return Array.from({ length: count }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    speed: 0.2 + Math.random() * 1.5,
    brightness: 0.3 + Math.random() * 0.7,
  }));
}

// --- SCROLLING GRID ---
function drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number, offset: number) {
  ctx.strokeStyle = 'rgba(0, 255, 100, 0.08)';
  ctx.lineWidth = 1;
  const gridSize = 40;
  const yOff = offset % gridSize;
  for (let y = -gridSize + yOff; y < h + gridSize; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let x = 0; x < w; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
}

// --- FLOATING PIXEL CARS ---
interface PixelCar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  trail: { x: number; y: number }[];
}

function createPixelCar(w: number, h: number, color: string): PixelCar {
  const edge = Math.floor(Math.random() * 4);
  let x: number, y: number, vx: number, vy: number;
  const speed = 1 + Math.random() * 2;
  if (edge === 0) { x = -20; y = Math.random() * h; vx = speed; vy = (Math.random() - 0.5) * speed; }
  else if (edge === 1) { x = w + 20; y = Math.random() * h; vx = -speed; vy = (Math.random() - 0.5) * speed; }
  else if (edge === 2) { x = Math.random() * w; y = -20; vx = (Math.random() - 0.5) * speed; vy = speed; }
  else { x = Math.random() * w; y = h + 20; vx = (Math.random() - 0.5) * speed; vy = -speed; }
  return { x, y, vx, vy, color, trail: [] };
}

function drawPixelCar(ctx: CanvasRenderingContext2D, car: PixelCar) {
  // Trail
  for (let i = 0; i < car.trail.length; i++) {
    const alpha = i / car.trail.length * 0.4;
    ctx.fillStyle = car.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
    ctx.fillRect(Math.floor(car.trail[i].x), Math.floor(car.trail[i].y), 4, 4);
  }
  // Car body (pixel art style)
  const px = Math.floor(car.x);
  const py = Math.floor(car.y);
  ctx.fillStyle = car.color;
  // Body
  ctx.fillRect(px - 3, py - 6, 6, 12);
  // Wings
  ctx.fillRect(px - 5, py - 2, 10, 4);
  // Windshield
  ctx.fillStyle = '#88ccff';
  ctx.fillRect(px - 2, py - 4, 4, 3);
  // Exhaust glow
  ctx.fillStyle = '#ff440066';
  ctx.fillRect(px - 1, py + 6, 2, 2);
}

// --- MAIN LOBBY COMPONENT ---
interface LobbyProps {
  onStartRace: () => void;
  onSetName: (name: string) => void;
  onOpenEditor?: () => void;
  onSelectTrack?: (name: string) => void;
}

export default function Lobby({ onStartRace, onSetName, onOpenEditor, onSelectTrack }: LobbyProps) {
  const { lobbyPlayers, connected, localPlayerId, hostId } = useGameStore();
  const trackName = useGameStore(s => s.trackName);
  const [availableTracks, setAvailableTracks] = useState<{ name: string; fileName: string; pointCount: number }[]>([]);
  const isHost = localPlayerId !== null && localPlayerId === hostId;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ChiptuneEngine | null>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [volume, setVolume] = useState(0.15);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [hostUrl] = useState(() => {
    const { protocol, hostname, port } = window.location;
    return `${protocol}//${hostname}${port ? ':' + port : ''}`;
  });
  const [copied, setCopied] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; text: string; type: 'join' | 'leave'; color: string }[]>([]);
  const prevPlayersRef = useRef<typeof lobbyPlayers>([]);
  const toastIdRef = useRef(0);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef({
    stars: [] as Star[],
    explosions: [] as Explosion[],
    cars: [] as PixelCar[],
    gridOffset: 0,
    frame: 0,
    lastExplosion: 0,
  });

  const toggleMusic = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new ChiptuneEngine();
    }
    if (musicPlaying) {
      engineRef.current.stop();
      engineRef.current = null;
      setMusicPlaying(false);
    } else {
      engineRef.current.start();
      setMusicPlaying(true);
    }
  }, [musicPlaying]);

  const handleNameSubmit = useCallback(() => {
    const trimmed = nameInput.trim();
    if (trimmed.length > 0) {
      onSetName(trimmed);
    }
    setEditingName(false);
  }, [nameInput, onSetName]);

  const startEditingName = useCallback(() => {
    const me = lobbyPlayers.find(p => p.id === localPlayerId);
    setNameInput(me?.name ?? '');
    setEditingName(true);
    setTimeout(() => nameInputRef.current?.focus(), 50);
  }, [lobbyPlayers, localPlayerId]);

  const copyUrl = useCallback(() => {
    navigator.clipboard.writeText(hostUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [hostUrl]);

  const triggerExplosion = useCallback((x?: number, y?: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ex = x ?? Math.random() * canvas.width;
    const ey = y ?? Math.random() * canvas.height;
    stateRef.current.explosions.push(createExplosion(ex, ey));
    if (engineRef.current && musicPlaying) {
      engineRef.current.playExplosion();
    }
  }, [musicPlaying]);

  // Canvas animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let animId: number;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      stateRef.current.stars = createStars(120, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);

    const CAR_COLORS = ['#ff4444', '#4488ff', '#44ff44', '#ffff44', '#ff44ff', '#44ffff', '#ff8844', '#aa44ff'];

    const animate = () => {
      const s = stateRef.current;
      const w = canvas.width;
      const h = canvas.height;
      s.frame++;

      // Clear
      ctx.fillStyle = '#0a0a1a';
      ctx.fillRect(0, 0, w, h);

      // Grid
      s.gridOffset += 0.5;
      drawGrid(ctx, w, h, s.gridOffset);

      // Stars
      for (const star of s.stars) {
        star.y += star.speed;
        if (star.y > h) { star.y = 0; star.x = Math.random() * w; }
        const flicker = 0.7 + Math.sin(s.frame * 0.1 + star.x) * 0.3;
        ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness * flicker})`;
        ctx.fillRect(Math.floor(star.x), Math.floor(star.y), 2, 2);
      }

      // Spawn pixel cars
      if (s.cars.length < 5 && s.frame % 90 === 0) {
        s.cars.push(createPixelCar(w, h, CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)]));
      }

      // Update & draw cars
      s.cars = s.cars.filter(car => {
        car.trail.push({ x: car.x, y: car.y });
        if (car.trail.length > 15) car.trail.shift();
        car.x += car.vx;
        car.y += car.vy;
        drawPixelCar(ctx, car);
        return car.x > -50 && car.x < w + 50 && car.y > -50 && car.y < h + 50;
      });

      // Random explosions
      if (s.frame - s.lastExplosion > 120 + Math.random() * 180) {
        s.lastExplosion = s.frame;
        s.explosions.push(createExplosion(
          50 + Math.random() * (w - 100),
          50 + Math.random() * (h - 100)
        ));
        if (engineRef.current) {
          engineRef.current.playExplosion();
        }
      }

      // Update & draw explosions
      s.explosions = s.explosions.filter(exp => {
        // Flash
        if (exp.flash > 0) {
          ctx.fillStyle = `rgba(255, 255, 200, ${exp.flash / 6 * 0.3})`;
          ctx.beginPath();
          ctx.arc(exp.x, exp.y, exp.flash * 8, 0, Math.PI * 2);
          ctx.fill();
          exp.flash--;
        }
        // Particles
        exp.particles = exp.particles.filter(p => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.05; // gravity
          p.vx *= 0.98;
          p.life--;
          const alpha = p.life / p.maxLife;
          ctx.fillStyle = p.color + Math.floor(alpha * 255).toString(16).padStart(2, '0');
          ctx.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);
          return p.life > 0;
        });
        return exp.particles.length > 0;
      });

      // Scanline effect
      ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
      for (let y = 0; y < h; y += 3) {
        ctx.fillRect(0, y, w, 1);
      }

      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Cleanup music on unmount
  useEffect(() => {
    return () => {
      if (engineRef.current) {
        engineRef.current.stop();
        engineRef.current = null;
      }
    };
  }, []);

  // Update volume
  useEffect(() => {
    if (engineRef.current) engineRef.current.setVolume(volume);
  }, [volume]);

  // Load available tracks
  useEffect(() => {
    fetch('/api/tracks')
      .then(r => r.ok ? r.json() : [])
      .then(setAvailableTracks)
      .catch(() => {});
  }, []);

  // Detect player joins/leaves and show toasts
  useEffect(() => {
    const prev = prevPlayersRef.current;
    const prevIds = new Set(prev.map(p => p.id));
    const currIds = new Set(lobbyPlayers.map(p => p.id));

    const newToasts: typeof toasts = [];

    // Joined
    for (const p of lobbyPlayers) {
      if (!prevIds.has(p.id) && p.id !== localPlayerId) {
        newToasts.push({
          id: toastIdRef.current++,
          text: `${p.name.toUpperCase()} JOINED THE RACE!`,
          type: 'join',
          color: p.color,
        });
      }
    }

    // Left
    for (const p of prev) {
      if (!currIds.has(p.id)) {
        newToasts.push({
          id: toastIdRef.current++,
          text: `${p.name.toUpperCase()} LEFT THE RACE`,
          type: 'leave',
          color: p.color,
        });
      }
    }

    if (newToasts.length > 0) {
      setToasts(t => [...t, ...newToasts]);
      // Auto-remove after 3s
      for (const toast of newToasts) {
        setTimeout(() => {
          setToasts(t => t.filter(tt => tt.id !== toast.id));
        }, 3000);
      }
    }

    prevPlayersRef.current = lobbyPlayers;
  }, [lobbyPlayers, localPlayerId]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0a1a]">
      {/* Background canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        onClick={(e) => triggerExplosion(e.clientX, e.clientY)}
      />

      {/* UI overlay */}
      <div className="relative z-10 flex flex-col items-center justify-center h-full pointer-events-none">
        {/* Title */}
        <div className="text-center mb-8 pointer-events-auto">
          <h1
            className="text-7xl font-black tracking-tighter mb-1 animate-pulse"
            style={{
              fontFamily: 'monospace',
              textShadow: '0 0 20px #ff4444, 0 0 40px #ff4444, 0 0 80px #ff000066, 4px 4px 0 #000',
              color: '#ff4444',
              imageRendering: 'pixelated',
            }}
          >
            TURBO DASH
          </h1>
          <p
            className="text-lg tracking-[0.5em] uppercase"
            style={{
              fontFamily: 'monospace',
              color: '#44ff88',
              textShadow: '0 0 10px #44ff88',
            }}
          >
            Insert Coin to Race
          </p>

          {/* Blinking text */}
          <p
            className="mt-4 text-sm animate-blink"
            style={{
              fontFamily: 'monospace',
              color: '#ffff44',
              textShadow: '0 0 5px #ffff44',
              animation: 'blink 1s step-end infinite',
            }}
          >
            &gt;&gt; CLICK ANYWHERE FOR EXPLOSIONS &lt;&lt;
          </p>
        </div>

        {/* Music controls */}
        <div className="flex items-center gap-3 mb-6 pointer-events-auto">
          <button
            onClick={toggleMusic}
            className="px-4 py-2 border-2 text-sm font-bold transition-all active:scale-95"
            style={{
              fontFamily: 'monospace',
              borderColor: musicPlaying ? '#44ff88' : '#666',
              color: musicPlaying ? '#44ff88' : '#666',
              background: musicPlaying ? 'rgba(68, 255, 136, 0.1)' : 'rgba(0,0,0,0.5)',
              textShadow: musicPlaying ? '0 0 8px #44ff88' : 'none',
              imageRendering: 'pixelated',
            }}
          >
            {musicPlaying ? '♫ MUSIC ON' : '♫ MUSIC OFF'}
          </button>
          {musicPlaying && (
            <input
              type="range"
              min="0"
              max="0.3"
              step="0.01"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-20 accent-green-400"
            />
          )}
        </div>

        {!connected ? (
          <div
            className="text-xl"
            style={{
              fontFamily: 'monospace',
              color: '#ffff44',
              textShadow: '0 0 10px #ffff44',
              animation: 'blink 0.8s step-end infinite',
            }}
          >
            CONNECTING...
          </div>
        ) : (
          <>
            {/* Player list */}
            <div
              className="w-full max-w-md mb-8 p-6 pointer-events-auto"
              style={{
                background: 'rgba(0, 0, 0, 0.7)',
                border: '2px solid #44ff88',
                boxShadow: '0 0 15px rgba(68, 255, 136, 0.2), inset 0 0 30px rgba(68, 255, 136, 0.05)',
                imageRendering: 'pixelated',
              }}
            >
              <h2
                className="text-xl font-bold mb-4 text-center"
                style={{
                  fontFamily: 'monospace',
                  color: '#44ff88',
                  textShadow: '0 0 8px #44ff88',
                }}
              >
                RACERS [{lobbyPlayers.length}/8]
              </h2>
              <div className="space-y-2">
                {lobbyPlayers.map((player, i) => {
                  const isMe = player.id === localPlayerId;
                  return (
                    <div
                      key={player.id}
                      className="flex items-center gap-3 px-4 py-2 group"
                      style={{
                        background: isMe ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.03)',
                        borderLeft: `4px solid ${player.color}`,
                        animation: `slideIn 0.3s ease-out ${i * 0.1}s both`,
                      }}
                    >
                      {/* Pixel car icon */}
                      <div className="relative w-6 h-6 flex-shrink-0">
                        <div
                          className="absolute inset-1"
                          style={{ backgroundColor: player.color, boxShadow: `0 0 6px ${player.color}` }}
                        />
                      </div>

                      {isMe && editingName ? (
                        <form
                          onSubmit={(e) => { e.preventDefault(); handleNameSubmit(); }}
                          className="flex-1 flex gap-2"
                        >
                          <input
                            ref={nameInputRef}
                            type="text"
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            onBlur={handleNameSubmit}
                            maxLength={16}
                            className="flex-1 bg-black/50 border px-2 py-1 text-sm font-bold outline-none"
                            style={{
                              fontFamily: 'monospace',
                              color: player.color,
                              borderColor: player.color,
                              textShadow: `0 0 6px ${player.color}44`,
                              caretColor: '#44ff88',
                            }}
                          />
                        </form>
                      ) : (
                        <span
                          className="font-bold text-sm flex-1"
                          style={{
                            fontFamily: 'monospace',
                            color: player.color,
                            textShadow: `0 0 6px ${player.color}44`,
                          }}
                        >
                          P{i + 1} {player.name.toUpperCase()}
                          {isMe && (
                            <span className="text-gray-500 ml-2">[YOU]</span>
                          )}
                        </span>
                      )}

                      {player.id === hostId && (
                        <span
                          className="text-xs px-1.5 py-0.5 font-bold"
                          style={{
                            fontFamily: 'monospace',
                            color: '#ffaa00',
                            border: '1px solid #ffaa0066',
                            background: 'rgba(255,170,0,0.08)',
                            textShadow: '0 0 6px #ffaa00',
                            animation: 'glow 2s ease-in-out infinite alternate',
                          }}
                        >
                          HOST
                        </span>
                      )}

                      {isMe && !editingName && (
                        <button
                          onClick={startEditingName}
                          className="text-xs px-2 py-1 transition-all hover:scale-110 active:scale-95"
                          style={{
                            fontFamily: 'monospace',
                            color: '#ffff44',
                            border: '1px solid #ffff4466',
                            background: 'rgba(255,255,68,0.05)',
                            textShadow: '0 0 4px #ffff44',
                          }}
                        >
                          RENAME
                        </button>
                      )}

                      {/* Ready indicator */}
                      {!isMe || !editingName ? (
                        <div className="flex gap-1">
                          {[0, 1, 2].map(j => (
                            <div
                              key={j}
                              className="w-2 h-2"
                              style={{
                                backgroundColor: '#44ff88',
                                animation: `blink 1s step-end infinite ${j * 0.2}s`,
                              }}
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {lobbyPlayers.length === 0 && (
                  <p
                    className="text-center py-6 text-sm"
                    style={{
                      fontFamily: 'monospace',
                      color: '#666',
                      animation: 'blink 1.5s step-end infinite',
                    }}
                  >
                    WAITING FOR CHALLENGERS...
                  </p>
                )}
              </div>
            </div>

            {/* Start button - host only */}
            {isHost ? (
              <button
                onClick={onStartRace}
                disabled={lobbyPlayers.length < 1}
                className="px-10 py-4 font-black text-2xl tracking-wider transition-all transform hover:scale-110 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed pointer-events-auto"
                style={{
                  fontFamily: 'monospace',
                  background: lobbyPlayers.length >= 1
                    ? 'linear-gradient(180deg, #44ff88 0%, #22aa55 100%)'
                    : '#333',
                  color: '#000',
                  border: 'none',
                  boxShadow: lobbyPlayers.length >= 1
                    ? '0 0 30px rgba(68, 255, 136, 0.5), 0 4px 0 #117733, inset 0 1px 0 rgba(255,255,255,0.3)'
                    : 'none',
                  textShadow: '0 1px 0 rgba(255,255,255,0.3)',
                  imageRendering: 'pixelated',
                }}
              >
                START RACE
              </button>
            ) : (
              <div
                className="px-10 py-4 text-center pointer-events-auto"
                style={{
                  fontFamily: 'monospace',
                  border: '2px dashed #ffaa0044',
                  background: 'rgba(255, 170, 0, 0.03)',
                }}
              >
                <p
                  className="text-lg font-bold"
                  style={{
                    color: '#ffaa00',
                    textShadow: '0 0 8px #ffaa0044',
                    animation: 'blink 1.5s step-end infinite',
                  }}
                >
                  WAITING FOR HOST TO START
                </p>
                <p
                  className="text-xs mt-1"
                  style={{ color: '#ffaa0088', fontFamily: 'monospace' }}
                >
                  GET READY...
                </p>
              </div>
            )}

            {/* Track info & controls */}
            <div className="flex items-center gap-3 mt-4 pointer-events-auto">
              {/* Current track display */}
              <div
                className="px-3 py-2 text-xs"
                style={{
                  fontFamily: 'monospace',
                  background: 'rgba(0,0,0,0.5)',
                  border: '1px solid #44ffff44',
                  color: '#44ffff',
                  textShadow: '0 0 4px #44ffff44',
                }}
              >
                TRACK: {trackName.toUpperCase()}
              </div>

              {/* Track selector - host only */}
              {isHost && onSelectTrack && (
                <select
                  onChange={e => onSelectTrack(e.target.value)}
                  className="px-2 py-2 text-xs outline-none cursor-pointer"
                  style={{
                    fontFamily: 'monospace',
                    background: 'rgba(0,0,0,0.7)',
                    border: '1px solid #ffaa0066',
                    color: '#ffaa00',
                  }}
                >
                  <option value="Default">DEFAULT</option>
                  {availableTracks.map(t => (
                    <option key={t.fileName} value={t.fileName}>
                      {t.name.toUpperCase()} ({t.pointCount}pts)
                    </option>
                  ))}
                </select>
              )}

              {/* Track editor button */}
              {onOpenEditor && (
                <button
                  onClick={onOpenEditor}
                  className="px-3 py-2 text-xs font-bold transition-all hover:scale-105 active:scale-95"
                  style={{
                    fontFamily: 'monospace',
                    background: 'rgba(255, 136, 0, 0.1)',
                    border: '1px solid #ff8800',
                    color: '#ff8800',
                    textShadow: '0 0 4px #ff880044',
                  }}
                >
                  TRACK EDITOR
                </button>
              )}
            </div>

            {/* Fun IP display */}
            <div
              className="mt-6 pointer-events-auto cursor-pointer"
              onClick={copyUrl}
              title="Click to copy!"
            >
              <div
                className="px-6 py-4 text-center relative overflow-hidden"
                style={{
                  background: 'rgba(0, 0, 0, 0.8)',
                  border: '2px solid #ff444488',
                  boxShadow: '0 0 20px rgba(255, 68, 68, 0.15), inset 0 0 20px rgba(255, 68, 68, 0.05)',
                }}
              >
                {/* Animated scan line */}
                <div
                  className="absolute left-0 right-0 h-px"
                  style={{
                    background: 'linear-gradient(90deg, transparent, #ff4444, transparent)',
                    animation: 'scanDown 3s linear infinite',
                  }}
                />
                <p
                  className="text-xs mb-2 tracking-[0.3em] uppercase"
                  style={{
                    fontFamily: 'monospace',
                    color: '#ff4444',
                    textShadow: '0 0 5px #ff4444',
                  }}
                >
                  -- TRANSMISSION FREQUENCY --
                </p>
                <div className="flex items-center justify-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: '#44ff88',
                      boxShadow: '0 0 6px #44ff88',
                      animation: 'blink 2s ease-in-out infinite',
                    }}
                  />
                  <p
                    className="text-lg font-bold tracking-widest"
                    style={{
                      fontFamily: 'monospace',
                      color: '#44ffff',
                      textShadow: '0 0 10px #44ffff, 0 0 20px #44ffff44',
                      animation: 'glitch 4s infinite',
                    }}
                  >
                    {hostUrl.replace(/https?:\/\//, '')}
                  </p>
                  <div
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor: '#44ff88',
                      boxShadow: '0 0 6px #44ff88',
                      animation: 'blink 2s ease-in-out infinite 0.5s',
                    }}
                  />
                </div>
                <p
                  className="text-xs mt-2"
                  style={{
                    fontFamily: 'monospace',
                    color: copied ? '#44ff88' : '#666',
                    textShadow: copied ? '0 0 5px #44ff88' : 'none',
                    transition: 'all 0.2s',
                  }}
                >
                  {copied ? '>> COPIED TO CLIPBOARD <<' : '[ CLICK TO COPY ]'}
                </p>
                {/* Corner decorations */}
                <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-red-500/50" />
                <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-red-500/50" />
                <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-red-500/50" />
                <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-red-500/50" />
              </div>
              <p
                className="text-xs mt-2 text-center"
                style={{
                  fontFamily: 'monospace',
                  color: '#ffff4488',
                  animation: 'blink 1.5s step-end infinite',
                }}
              >
                SHARE THIS WITH FRIENDS TO JOIN THE RACE
              </p>
            </div>
          </>
        )}

        {/* Bottom credits */}
        <div
          className="absolute bottom-4 text-center w-full"
          style={{ fontFamily: 'monospace' }}
        >
          <p
            className="text-xs"
            style={{
              color: '#333',
              letterSpacing: '0.2em',
            }}
          >
            &copy; TURBO DASH RACING 2026 | ALL RIGHTS RESERVED
          </p>
        </div>
      </div>

      {/* Chat */}
      <Chat />

      {/* Toast notifications */}
      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="px-5 py-2.5 flex items-center gap-3"
            style={{
              fontFamily: 'monospace',
              fontSize: '13px',
              fontWeight: 'bold',
              background: 'rgba(0, 0, 0, 0.85)',
              border: `2px solid ${toast.type === 'join' ? '#44ff88' : '#ff4444'}`,
              boxShadow: toast.type === 'join'
                ? '0 0 15px rgba(68, 255, 136, 0.3)'
                : '0 0 15px rgba(255, 68, 68, 0.3)',
              color: toast.type === 'join' ? '#44ff88' : '#ff4444',
              textShadow: toast.type === 'join'
                ? '0 0 6px #44ff88'
                : '0 0 6px #ff4444',
              animation: 'toastIn 0.3s ease-out, toastOut 0.4s ease-in 2.6s forwards',
              whiteSpace: 'nowrap',
            }}
          >
            {/* Player color dot */}
            <div
              className="w-3 h-3 flex-shrink-0"
              style={{
                backgroundColor: toast.color,
                boxShadow: `0 0 6px ${toast.color}`,
              }}
            />
            <span>
              {toast.type === 'join' ? '+ ' : '- '}
              {toast.text}
            </span>
            {/* Decorative pixels */}
            <div className="flex gap-0.5">
              {toast.type === 'join' ? (
                <>
                  <div className="w-1.5 h-1.5" style={{ backgroundColor: '#44ff88' }} />
                  <div className="w-1.5 h-1.5" style={{ backgroundColor: '#44ff8888' }} />
                  <div className="w-1.5 h-1.5" style={{ backgroundColor: '#44ff8844' }} />
                </>
              ) : (
                <>
                  <div className="w-1.5 h-1.5" style={{ backgroundColor: '#ff4444' }} />
                  <div className="w-1.5 h-1.5" style={{ backgroundColor: '#ff444488' }} />
                  <div className="w-1.5 h-1.5" style={{ backgroundColor: '#ff444444' }} />
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Inject keyframe animations */}
      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        @keyframes slideIn {
          from { transform: translateX(-20px); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes scanDown {
          0% { top: -2px; }
          100% { top: 100%; }
        }
        @keyframes toastIn {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes toastOut {
          from { transform: translateY(0); opacity: 1; }
          to { transform: translateY(-10px); opacity: 0; }
        }
        @keyframes glow {
          from { box-shadow: 0 0 4px rgba(255,170,0,0.3); }
          to { box-shadow: 0 0 12px rgba(255,170,0,0.6); }
        }
        @keyframes glitch {
          0%, 92%, 100% { transform: translate(0); }
          93% { transform: translate(-2px, 1px); filter: hue-rotate(90deg); }
          94% { transform: translate(2px, -1px); }
          95% { transform: translate(-1px, -1px); filter: hue-rotate(0deg); }
          96% { transform: translate(1px, 2px); filter: hue-rotate(-90deg); }
          97% { transform: translate(0); filter: hue-rotate(0deg); }
        }
      `}</style>
    </div>
  );
}
