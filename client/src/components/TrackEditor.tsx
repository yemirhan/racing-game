import React, { useRef, useState, useEffect, useCallback } from 'react';
import type { TrackData } from '@shared/types';
import { validateTrack, generateCheckpoints, generatePowerUpLocations, generateRampZones } from '@shared/track-utils';

interface TrackEditorProps {
  onBack: () => void;
  onSelectTrack?: (name: string) => void;
}

interface Point {
  x: number;
  z: number;
}

// Catmull-Rom spline for preview
function catmullRomSpline(points: Point[], numSamples: number = 200): Point[] {
  if (points.length < 3) return points;
  const result: Point[] = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const segs = Math.ceil(numSamples / n);
    for (let t = 0; t < segs; t++) {
      const f = t / segs;
      const ff = f * f;
      const fff = ff * f;
      result.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * f + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * ff + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * fff),
        z: 0.5 * ((2 * p1.z) + (-p0.z + p2.z) * f + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * ff + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * fff),
      });
    }
  }
  return result;
}

export default function TrackEditor({ onBack, onSelectTrack }: TrackEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const [trackName, setTrackName] = useState('My Track');
  const [trackWidth, setTrackWidth] = useState(14);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [pan, setPan] = useState({ x: 0, z: 0 });
  const [zoom, setZoom] = useState(2.5);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, z: 0 });
  const [panStartOffset, setPanStartOffset] = useState({ x: 0, z: 0 });
  const [savedTracks, setSavedTracks] = useState<{ name: string; pointCount: number }[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [checkpoints, setCheckpoints] = useState<TrackData['checkpoints']>([]);
  const [powerUpLocs, setPowerUpLocs] = useState<Point[]>([]);
  const [rampZones, setRampZones] = useState<TrackData['rampZones']>([]);

  // Load saved tracks list
  const loadTrackList = useCallback(async () => {
    try {
      const res = await fetch('/api/tracks');
      if (res.ok) setSavedTracks(await res.json());
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { loadTrackList(); }, [loadTrackList]);

  // Convert world coords to canvas coords
  const worldToCanvas = useCallback((wx: number, wz: number, canvas: HTMLCanvasElement) => {
    const cx = canvas.width / 2;
    const cz = canvas.height / 2;
    return {
      x: cx + (wx - pan.x) * zoom,
      y: cz + (wz - pan.z) * zoom,
    };
  }, [pan, zoom]);

  // Convert canvas coords to world coords
  const canvasToWorld = useCallback((cx: number, cy: number, canvas: HTMLCanvasElement) => {
    const midX = canvas.width / 2;
    const midY = canvas.height / 2;
    return {
      x: (cx - midX) / zoom + pan.x,
      z: (cy - midY) / zoom + pan.z,
    };
  }, [pan, zoom]);

  // Find point near canvas position
  const findPointNear = useCallback((cx: number, cy: number, canvas: HTMLCanvasElement): number => {
    const threshold = 12 / zoom;
    for (let i = 0; i < points.length; i++) {
      const sc = worldToCanvas(points[i].x, points[i].z, canvas);
      const dx = sc.x - cx;
      const dy = sc.y - cy;
      if (Math.sqrt(dx * dx + dy * dy) < 12) return i;
    }
    return -1;
  }, [points, zoom, worldToCanvas]);

  // Draw
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const w = canvas.width;
    const h = canvas.height;

    // Clear
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    const gridSize = 20;
    const gridWorldSize = gridSize * zoom;
    const startX = (-pan.x * zoom + w / 2) % gridWorldSize;
    const startY = (-pan.z * zoom + h / 2) % gridWorldSize;
    for (let x = startX; x < w; x += gridWorldSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = startY; y < h; y += gridWorldSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Spline preview with width band
    if (points.length >= 3) {
      const spline = catmullRomSpline(points, 300);

      // Width band
      ctx.fillStyle = 'rgba(100, 100, 100, 0.3)';
      ctx.beginPath();
      const halfW = trackWidth / 2;
      // Forward pass (left edge)
      for (let i = 0; i < spline.length; i++) {
        const next = spline[(i + 1) % spline.length];
        const dx = next.x - spline[i].x;
        const dz = next.z - spline[i].z;
        const len = Math.sqrt(dx * dx + dz * dz) || 1;
        const nx = -dz / len, nz = dx / len;
        const sc = worldToCanvas(spline[i].x + nx * halfW, spline[i].z + nz * halfW, canvas);
        if (i === 0) ctx.moveTo(sc.x, sc.y);
        else ctx.lineTo(sc.x, sc.y);
      }
      // Backward pass (right edge)
      for (let i = spline.length - 1; i >= 0; i--) {
        const next = spline[(i + 1) % spline.length];
        const dx = next.x - spline[i].x;
        const dz = next.z - spline[i].z;
        const len = Math.sqrt(dx * dx + dz * dz) || 1;
        const nx = -dz / len, nz = dx / len;
        const sc = worldToCanvas(spline[i].x - nx * halfW, spline[i].z - nz * halfW, canvas);
        ctx.lineTo(sc.x, sc.y);
      }
      ctx.closePath();
      ctx.fill();

      // Center line
      ctx.strokeStyle = '#888';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < spline.length; i++) {
        const sc = worldToCanvas(spline[i].x, spline[i].z, canvas);
        if (i === 0) ctx.moveTo(sc.x, sc.y);
        else ctx.lineTo(sc.x, sc.y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Checkpoints
    for (const cp of checkpoints) {
      const sc = worldToCanvas(cp.point.x, cp.point.z, canvas);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = cp.index === 0 ? '#44ff88' : '#ffff44';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sc.x - 10, sc.y - 10);
      ctx.lineTo(sc.x + 10, sc.y + 10);
      ctx.moveTo(sc.x + 10, sc.y - 10);
      ctx.lineTo(sc.x - 10, sc.y + 10);
      ctx.stroke();
      ctx.setLineDash([]);

      if (cp.index === 0) {
        ctx.fillStyle = '#44ff88';
        ctx.font = '10px monospace';
        ctx.fillText('START', sc.x + 12, sc.y - 4);
      }
    }

    // Power-up locations
    for (const loc of powerUpLocs) {
      const sc = worldToCanvas(loc.x, loc.z, canvas);
      ctx.fillStyle = '#ff44ff';
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ramp zones
    for (const ramp of rampZones) {
      const sc = worldToCanvas(ramp.x, ramp.z, canvas);
      const r = ramp.radius * zoom;
      ctx.fillStyle = 'rgba(255, 136, 0, 0.2)';
      ctx.strokeStyle = '#ff8800';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff8800';
      ctx.font = '9px monospace';
      ctx.fillText('RAMP', sc.x - 14, sc.y + 3);
    }

    // Control points
    for (let i = 0; i < points.length; i++) {
      const sc = worldToCanvas(points[i].x, points[i].z, canvas);
      ctx.fillStyle = i === 0 ? '#44ff88' : '#4488ff';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), sc.x, sc.y);
    }

    // Connection lines between adjacent control points
    if (points.length >= 2) {
      ctx.strokeStyle = 'rgba(68, 136, 255, 0.3)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (let i = 0; i < points.length; i++) {
        const a = worldToCanvas(points[i].x, points[i].z, canvas);
        const b = worldToCanvas(points[(i + 1) % points.length].x, points[(i + 1) % points.length].z, canvas);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  }, [points, trackWidth, pan, zoom, checkpoints, powerUpLocs, rampZones, worldToCanvas]);

  // Resize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    if (e.button === 2) {
      // Right click - check if on a point to delete, otherwise start panning
      const idx = findPointNear(cx, cy, canvas);
      if (idx >= 0) {
        e.preventDefault();
        setPoints(prev => prev.filter((_, i) => i !== idx));
        return;
      }
      setIsPanning(true);
      setPanStart({ x: e.clientX, z: e.clientY });
      setPanStartOffset({ ...pan });
      return;
    }

    if (e.button === 0) {
      const idx = findPointNear(cx, cy, canvas);
      if (idx >= 0) {
        setDragIndex(idx);
      } else {
        const world = canvasToWorld(cx, cy, canvas);
        setPoints(prev => [...prev, { x: Math.round(world.x), z: Math.round(world.z) }]);
      }
    }
  }, [findPointNear, canvasToWorld, pan]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isPanning) {
      const dx = e.clientX - panStart.x;
      const dy = e.clientY - panStart.z;
      setPan({ x: panStartOffset.x - dx / zoom, z: panStartOffset.z - dy / zoom });
      return;
    }

    if (dragIndex !== null) {
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      const world = canvasToWorld(cx, cy, canvas);
      setPoints(prev => prev.map((p, i) => i === dragIndex ? { x: Math.round(world.x), z: Math.round(world.z) } : p));
    }
  }, [dragIndex, isPanning, panStart, panStartOffset, zoom, canvasToWorld]);

  const handleMouseUp = useCallback(() => {
    setDragIndex(null);
    setIsPanning(false);
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    setZoom(prev => Math.max(0.5, Math.min(10, prev * (1 - e.deltaY * 0.001))));
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  const autoGenerate = useCallback(() => {
    if (points.length < 6) {
      setMessage('Need at least 6 points to auto-generate');
      setTimeout(() => setMessage(null), 3000);
      return;
    }
    setCheckpoints(generateCheckpoints(points, 6));
    setPowerUpLocs(generatePowerUpLocations(points, 7));
    setRampZones(generateRampZones(points, 3));
    setMessage('Auto-generated checkpoints, power-ups, and ramps!');
    setTimeout(() => setMessage(null), 3000);
  }, [points]);

  const saveTrack = useCallback(async () => {
    const error = validateTrack({ name: trackName, points, width: trackWidth });
    if (error) {
      setMessage(error);
      setTimeout(() => setMessage(null), 3000);
      return;
    }

    // Auto-generate if not done yet
    let cps = checkpoints;
    let pus = powerUpLocs;
    let rz = rampZones;
    if (cps.length === 0) {
      cps = generateCheckpoints(points, 6);
      pus = generatePowerUpLocations(points, 7);
      rz = generateRampZones(points, 3);
      setCheckpoints(cps);
      setPowerUpLocs(pus);
      setRampZones(rz);
    }

    const track: TrackData = {
      name: trackName,
      points,
      width: trackWidth,
      checkpoints: cps,
      powerUpLocations: pus,
      rampZones: rz,
    };

    try {
      const res = await fetch('/api/tracks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(track),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage(`Track saved as "${data.name}"!`);
        loadTrackList();
      } else {
        setMessage(data.error || 'Save failed');
      }
    } catch {
      setMessage('Failed to save track');
    }
    setTimeout(() => setMessage(null), 3000);
  }, [trackName, points, trackWidth, checkpoints, powerUpLocs, rampZones, loadTrackList]);

  const loadTrack = useCallback(async (name: string) => {
    try {
      const res = await fetch(`/api/tracks/${encodeURIComponent(name)}`);
      if (res.ok) {
        const track: TrackData = await res.json();
        setPoints(track.points);
        setTrackName(track.name);
        setTrackWidth(track.width);
        setCheckpoints(track.checkpoints);
        setPowerUpLocs(track.powerUpLocations);
        setRampZones(track.rampZones);

        // Center view on loaded track
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const p of track.points) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.z < minZ) minZ = p.z;
          if (p.z > maxZ) maxZ = p.z;
        }
        setPan({ x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 });
        const range = Math.max(maxX - minX, maxZ - minZ);
        if (range > 0) setZoom(Math.min(4, (window.innerWidth * 0.5) / range));

        setMessage(`Loaded "${track.name}"`);
        setTimeout(() => setMessage(null), 3000);
      }
    } catch {
      setMessage('Failed to load track');
      setTimeout(() => setMessage(null), 3000);
    }
  }, []);

  const deleteTrack = useCallback(async (name: string) => {
    try {
      await fetch(`/api/tracks/${encodeURIComponent(name)}`, { method: 'DELETE' });
      loadTrackList();
      setMessage(`Deleted "${name}"`);
      setTimeout(() => setMessage(null), 3000);
    } catch { /* ignore */ }
  }, [loadTrackList]);

  const clearTrack = useCallback(() => {
    setPoints([]);
    setCheckpoints([]);
    setPowerUpLocs([]);
    setRampZones([]);
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#1a1a2e]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
      />

      {/* Controls overlay */}
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-3 pointer-events-auto" style={{ fontFamily: 'monospace' }}>
        {/* Track name */}
        <div className="bg-black/80 border border-[#44ff88]/50 p-3 flex flex-col gap-2" style={{ boxShadow: '0 0 10px rgba(68,255,136,0.1)' }}>
          <label className="text-[#44ff88] text-xs tracking-wider">TRACK NAME</label>
          <input
            type="text"
            value={trackName}
            onChange={e => setTrackName(e.target.value)}
            maxLength={32}
            className="bg-black/50 border border-[#44ff88]/30 px-2 py-1 text-sm text-[#44ffff] outline-none focus:border-[#44ff88]"
          />
        </div>

        {/* Width slider */}
        <div className="bg-black/80 border border-[#44ff88]/50 p-3 flex flex-col gap-2">
          <label className="text-[#44ff88] text-xs tracking-wider">TRACK WIDTH: {trackWidth}</label>
          <input
            type="range"
            min="8"
            max="20"
            value={trackWidth}
            onChange={e => setTrackWidth(Number(e.target.value))}
            className="accent-green-400"
          />
        </div>

        {/* Info */}
        <div className="bg-black/80 border border-[#4488ff]/50 p-3 text-xs text-[#4488ff]">
          <div>POINTS: {points.length} {points.length < 6 && <span className="text-[#ff4444]">(min 6)</span>}</div>
          <div>CHECKPOINTS: {checkpoints.length}</div>
          <div>POWER-UPS: {powerUpLocs.length}</div>
          <div>RAMPS: {rampZones.length}</div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col gap-1.5">
          <button
            onClick={autoGenerate}
            className="bg-[#ff8800]/20 border border-[#ff8800] text-[#ff8800] px-3 py-2 text-xs font-bold hover:bg-[#ff8800]/30 active:scale-95 transition-all"
          >
            AUTO-GENERATE
          </button>
          <button
            onClick={saveTrack}
            className="bg-[#44ff88]/20 border border-[#44ff88] text-[#44ff88] px-3 py-2 text-xs font-bold hover:bg-[#44ff88]/30 active:scale-95 transition-all"
          >
            SAVE TRACK
          </button>
          <button
            onClick={clearTrack}
            className="bg-[#ff4444]/20 border border-[#ff4444] text-[#ff4444] px-3 py-2 text-xs font-bold hover:bg-[#ff4444]/30 active:scale-95 transition-all"
          >
            CLEAR ALL
          </button>
          <button
            onClick={onBack}
            className="bg-white/10 border border-white/30 text-white px-3 py-2 text-xs font-bold hover:bg-white/20 active:scale-95 transition-all"
          >
            BACK TO LOBBY
          </button>
        </div>
      </div>

      {/* Saved tracks panel */}
      <div className="absolute top-4 right-4 z-10 pointer-events-auto" style={{ fontFamily: 'monospace' }}>
        <div className="bg-black/80 border border-[#ffff44]/50 p-3 min-w-[200px]" style={{ boxShadow: '0 0 10px rgba(255,255,68,0.1)' }}>
          <label className="text-[#ffff44] text-xs tracking-wider block mb-2">SAVED TRACKS</label>
          {savedTracks.length === 0 ? (
            <div className="text-[#666] text-xs">No saved tracks</div>
          ) : (
            <div className="flex flex-col gap-1 max-h-60 overflow-y-auto">
              {savedTracks.map(t => (
                <div key={t.name} className="flex items-center gap-1">
                  <button
                    onClick={() => loadTrack(t.name)}
                    className="flex-1 text-left text-xs text-[#44ffff] hover:text-white px-2 py-1 hover:bg-white/10 transition-all truncate"
                  >
                    {t.name} ({t.pointCount}pts)
                  </button>
                  <button
                    onClick={() => deleteTrack(t.name)}
                    className="text-[#ff4444] text-xs px-1 hover:bg-[#ff4444]/20"
                  >
                    X
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Help text */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 pointer-events-none" style={{ fontFamily: 'monospace' }}>
        <div className="bg-black/60 px-4 py-2 text-xs text-white/60 text-center">
          LEFT CLICK: Place point | DRAG: Move point | RIGHT CLICK on point: Delete | RIGHT DRAG: Pan | SCROLL: Zoom
        </div>
      </div>

      {/* Message toast */}
      {message && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
          <div
            className="bg-black/90 border-2 border-[#44ff88] px-6 py-3 text-sm font-bold"
            style={{
              fontFamily: 'monospace',
              color: message.includes('error') || message.includes('must') || message.includes('Need') || message.includes('too close') ? '#ff4444' : '#44ff88',
              textShadow: '0 0 8px currentColor',
              boxShadow: '0 0 20px rgba(68,255,136,0.3)',
            }}
          >
            {message}
          </div>
        </div>
      )}
    </div>
  );
}
