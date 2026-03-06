import { getOrCreateRoom, addPlayer, removePlayer, getRoom } from './rooms';
import { broadcastLobby, startCountdown } from './game-loop';
import { MessageType } from '../shared/types';
import type { TrackData } from '../shared/types';
import { readFileSync, existsSync, mkdirSync, readdirSync, writeFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import { networkInterfaces } from 'os';
import { setActiveTrack, getActiveTrack, DEFAULT_TRACK } from './track';
import { validateTrack } from '../shared/track-utils';

const PORT = 3000;
const isDev = process.env.NODE_ENV !== 'production';
const clientDistPath = join(import.meta.dir, '..', 'client', 'dist');
const tracksDir = join(import.meta.dir, 'tracks');

// Ensure tracks directory exists
if (!existsSync(tracksDir)) {
  mkdirSync(tracksDir, { recursive: true });
}

// Get local IP for display
function getLocalIP(): string {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]!) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

// MIME types for static files
const mimeTypes: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
};

function getMimeType(path: string): string {
  const ext = path.substring(path.lastIndexOf('.'));
  return mimeTypes[ext] || 'application/octet-stream';
}

// Vite dev server proxy for development
async function proxyToVite(req: Request): Promise<Response> {
  const url = new URL(req.url);
  try {
    const viteUrl = `http://localhost:5173${url.pathname}${url.search}`;
    const resp = await fetch(viteUrl, {
      method: req.method,
      headers: req.headers,
    });
    return new Response(resp.body, {
      status: resp.status,
      headers: resp.headers,
    });
  } catch {
    return new Response('Vite dev server not running. Start it with: cd client && bunx --bun vite', { status: 502 });
  }
}

// Serve static files in production
function serveStatic(pathname: string): Response | null {
  let filePath = join(clientDistPath, pathname);

  // SPA fallback
  if (!existsSync(filePath) || pathname === '/') {
    filePath = join(clientDistPath, 'index.html');
  }

  if (existsSync(filePath)) {
    try {
      const content = readFileSync(filePath);
      return new Response(content, {
        headers: { 'Content-Type': getMimeType(filePath) },
      });
    } catch {
      return null;
    }
  }
  return null;
}

const server = Bun.serve({
  port: PORT,
  async fetch(req, server) {
    const url = new URL(req.url);

    // Track REST API
    if (url.pathname === '/api/tracks' && req.method === 'GET') {
      const files = readdirSync(tracksDir).filter(f => f.endsWith('.json'));
      const tracks = files.map(f => {
        try {
          const data = JSON.parse(readFileSync(join(tracksDir, f), 'utf-8'));
          const fileName = f.replace('.json', '');
          return { name: data.name, fileName, pointCount: data.points?.length ?? 0 };
        } catch { return null; }
      }).filter(Boolean);
      return new Response(JSON.stringify(tracks), { headers: { 'Content-Type': 'application/json' } });
    }

    if (url.pathname.startsWith('/api/tracks/') && req.method === 'GET') {
      const name = decodeURIComponent(url.pathname.slice('/api/tracks/'.length));
      const filePath = join(tracksDir, `${name}.json`);
      if (existsSync(filePath)) {
        return new Response(readFileSync(filePath, 'utf-8'), { headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('Not found', { status: 404 });
    }

    if (url.pathname === '/api/tracks' && req.method === 'POST') {
      try {
        const track: TrackData = await req.json();
        const error = validateTrack(track);
        if (error) return new Response(JSON.stringify({ error }), { status: 400, headers: { 'Content-Type': 'application/json' } });
        const safeName = track.name.replace(/[^a-zA-Z0-9_-]/g, '_');
        writeFileSync(join(tracksDir, `${safeName}.json`), JSON.stringify(track, null, 2));
        return new Response(JSON.stringify({ ok: true, name: safeName }), { headers: { 'Content-Type': 'application/json' } });
      } catch {
        return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      }
    }

    if (url.pathname.startsWith('/api/tracks/') && req.method === 'DELETE') {
      const name = decodeURIComponent(url.pathname.slice('/api/tracks/'.length));
      const filePath = join(tracksDir, `${name}.json`);
      if (existsSync(filePath)) {
        unlinkSync(filePath);
        return new Response(JSON.stringify({ ok: true }), { headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('Not found', { status: 404 });
    }

    // WebSocket upgrade
    if (url.pathname === '/ws') {
      const upgraded = server.upgrade(req);
      if (!upgraded) {
        return new Response('WebSocket upgrade failed', { status: 400 });
      }
      return undefined as any;
    }

    // Serve client
    if (isDev) {
      return proxyToVite(req);
    } else {
      const response = serveStatic(url.pathname);
      if (response) return response;
      return new Response('Not found', { status: 404 });
    }
  },
  websocket: {
    open(ws) {
      const room = getOrCreateRoom();
      const player = addPlayer(ws);

      if (!player) {
        ws.send(JSON.stringify({ type: 'error', message: 'Room is full or race in progress' }));
        ws.close();
        return;
      }

      (ws as any).playerId = player.id;

      // Send the player their ID and color
      ws.send(JSON.stringify({
        type: MessageType.JOIN,
        data: { id: player.id, color: player.color, name: player.name },
      }));

      // Send current track data
      ws.send(JSON.stringify({
        type: MessageType.TRACK_DATA,
        data: getActiveTrack(),
      }));

      // Broadcast updated lobby
      broadcastLobby(room);
    },
    message(ws, message) {
      const playerId = (ws as any).playerId as number;
      const room = getRoom();
      if (!room) return;

      const player = room.players.get(playerId);
      if (!player) return;

      try {
        const msg = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message as ArrayBuffer));

        switch (msg.type) {
          case MessageType.INPUT:
            player.input = msg.data;
            break;

          case MessageType.START_RACE:
            if (playerId === room.hostId && room.gameState.racePhase === 'lobby' && room.players.size >= 1) {
              startCountdown(room);
            }
            break;

          case MessageType.SET_NAME:
            if (typeof msg.data?.name === 'string' && room.gameState.racePhase === 'lobby') {
              const sanitized = msg.data.name.trim().slice(0, 16);
              if (sanitized.length > 0) {
                player.state.name = sanitized;
                broadcastLobby(room);
              }
            }
            break;

          case MessageType.SELECT_TRACK:
            if (playerId === room.hostId && room.gameState.racePhase === 'lobby') {
              const trackName = msg.data?.name;
              if (trackName === 'Default' || trackName === 'default') {
                setActiveTrack(DEFAULT_TRACK);
              } else if (typeof trackName === 'string') {
                // Try direct filename match first, then sanitized
                let filePath = join(tracksDir, `${trackName}.json`);
                if (!existsSync(filePath)) {
                  const safeName = trackName.replace(/[^a-zA-Z0-9_-]/g, '_');
                  filePath = join(tracksDir, `${safeName}.json`);
                }
                if (existsSync(filePath)) {
                  try {
                    const trackData: TrackData = JSON.parse(readFileSync(filePath, 'utf-8'));
                    setActiveTrack(trackData);
                  } catch (e) {
                    console.error('Failed to load track:', e);
                  }
                }
              }
              // Broadcast new track data to all clients
              const trackMsg = JSON.stringify({ type: MessageType.TRACK_DATA, data: getActiveTrack() });
              for (const [, p] of room.players) {
                try { p.ws.send(trackMsg); } catch (e) { }
              }
              broadcastLobby(room);
            }
            break;

          case MessageType.CHAT:
            if (typeof msg.data?.text === 'string') {
              const text = msg.data.text.trim().slice(0, 200);
              if (text.length > 0) {
                const chatMsg = JSON.stringify({
                  type: MessageType.CHAT,
                  data: {
                    id: Date.now(),
                    playerId,
                    name: player.state.name,
                    color: player.state.color,
                    text,
                    time: Date.now(),
                  },
                });
                for (const [, p] of room.players) {
                  try { p.ws.send(chatMsg); } catch (e) { }
                }
              }
            }
            break;
        }
      } catch (e) {
        console.error('Error parsing message:', e);
      }
    },
    close(ws) {
      const playerId = (ws as any).playerId as number;
      if (playerId !== undefined) {
        removePlayer(playerId);
        const room = getRoom();
        if (room) {
          broadcastLobby(room);
        }
      }
    },
  },
});

const localIP = getLocalIP();
console.log(`\n  Racing Game Server running!`);
console.log(`  Local:   http://localhost:${PORT}`);
console.log(`  Network: http://${localIP}:${PORT}`);
if (isDev) {
  console.log(`\n  Dev mode: Start Vite with: cd client && bunx --bun vite`);
}
console.log('');
