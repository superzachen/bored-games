const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { WebSocketServer } = require('ws');
const { newFour, dropFour } = require('./game-rules.js');

const ROOT = __dirname;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_IDLE_MS = 30 * 60 * 1000;

const STATIC_FILES = new Map([
  ['/', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/index.html', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/styles.css', { file: 'styles.css', type: 'text/css; charset=utf-8' }],
  ['/app.js', { file: 'app.js', type: 'application/javascript; charset=utf-8' }],
  ['/game-rules.js', { file: 'game-rules.js', type: 'application/javascript; charset=utf-8' }],
  ['/game-ui.js', { file: 'game-ui.js', type: 'application/javascript; charset=utf-8' }],
  ['/favicon.svg', { file: 'favicon.svg', type: 'image/svg+xml' }],
  ['/vendor/chess.js', { file: 'vendor/chess.js', type: 'application/javascript; charset=utf-8' }],
  ['/vendor/word-tiles-words.js', { file: 'vendor/word-tiles-words.js', type: 'application/javascript; charset=utf-8' }],
]);

function randomCode(rooms) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    if (!rooms.has(code)) return code;
  }
  throw new Error('Could not generate a unique room code.');
}

function cleanText(value, fallback, max) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().replace(/\s+/g, ' ').slice(0, max);
  return trimmed || fallback;
}

function send(ws, payload) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(payload));
}

function roomSnapshot(room) {
  return {
    code: room.code,
    name: room.name,
    game: room.game,
    ready: Boolean(room.seats[1] && room.seats[2]),
    players: [1, 2].map((seat) => {
      const entry = room.seats[seat];
      return entry ? { seat, name: entry.name, connected: Boolean(entry.ws && entry.ws.readyState === 1) } : null;
    }),
    state: room.state,
  };
}

function broadcast(room, excludeWs = null) {
  const payload = { type: 'state', room: roomSnapshot(room) };
  for (const seat of [1, 2]) {
    const client = room.seats[seat]?.ws;
    if (client && client !== excludeWs) send(client, payload);
  }
}

function createAppServer({ cleanupIntervalMs = 60_000 } = {}) {
  const rooms = new Map();

  const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method not allowed');
      return;
    }

    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
      return;
    }

    const entry = STATIC_FILES.get(url.pathname);
    if (!entry) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    fs.readFile(path.join(ROOT, entry.file), (err, data) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal server error');
        return;
      }
      res.writeHead(200, { 'Content-Type': entry.type, 'Cache-Control': 'no-cache' });
      if (req.method === 'HEAD') res.end();
      else res.end(data);
    });
  });

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

  function detach(ws) {
    const membership = ws.membership;
    if (!membership) return;
    ws.membership = null;
    const room = rooms.get(membership.code);
    if (!room) return;
    const seatEntry = room.seats[membership.seat];
    if (seatEntry && seatEntry.ws === ws) {
      seatEntry.ws = null;
      room.updatedAt = Date.now();
      broadcast(room);
    }
  }

  wss.on('connection', (ws) => {
    ws.membership = null;

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        send(ws, { type: 'error', message: 'Invalid message format.' });
        return;
      }
      if (!msg || typeof msg.type !== 'string') {
        send(ws, { type: 'error', message: 'Missing message type.' });
        return;
      }

      if (msg.type === 'create') {
        detach(ws);
        const code = randomCode(rooms);
        const token = crypto.randomBytes(16).toString('hex');
        const room = {
          code,
          name: cleanText(msg.name, 'Four in a Row', 40),
          game: 'four',
          state: newFour(),
          seats: {
            1: { token, name: cleanText(msg.playerName, 'Player 1', 24), ws },
            2: null,
          },
          updatedAt: Date.now(),
        };
        rooms.set(code, room);
        ws.membership = { code, seat: 1 };
        send(ws, { type: 'joined', code, seat: 1, token, room: roomSnapshot(room) });
        return;
      }

      if (msg.type === 'join') {
        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        if (!/^[A-Z0-9]{6}$/.test(code)) {
          send(ws, { type: 'error', code: 'INVALID_CODE', message: 'Enter a 6-character room code.' });
          return;
        }
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'error', code: 'NOT_FOUND', message: `No room found with code ${code}.` });
          return;
        }

        const token = typeof msg.token === 'string' ? msg.token : '';
        let seat = null;
        if (token) {
          for (const candidate of [1, 2]) {
            if (room.seats[candidate]?.token === token) {
              seat = candidate;
              break;
            }
          }
        }

        detach(ws);

        if (seat !== null) {
          const seatEntry = room.seats[seat];
          if (seatEntry.ws && seatEntry.ws !== ws) {
            seatEntry.ws.membership = null;
            seatEntry.ws.close(4000, 'Reconnected from another tab');
          }
          seatEntry.ws = ws;
          if (msg.playerName) seatEntry.name = cleanText(msg.playerName, seatEntry.name, 24);
          room.updatedAt = Date.now();
          ws.membership = { code, seat };
          send(ws, { type: 'joined', code, seat, token: seatEntry.token, room: roomSnapshot(room) });
          broadcast(room, ws);
          return;
        }

        if (room.seats[2]) {
          send(ws, { type: 'error', code: 'ROOM_FULL', message: 'That room already has two players.' });
          return;
        }

        const newToken = crypto.randomBytes(16).toString('hex');
        room.seats[2] = { token: newToken, name: cleanText(msg.playerName, 'Player 2', 24), ws };
        room.updatedAt = Date.now();
        ws.membership = { code, seat: 2 };
        send(ws, { type: 'joined', code, seat: 2, token: newToken, room: roomSnapshot(room) });
        broadcast(room, ws);
        return;
      }

      if (msg.type === 'move') {
        const membership = ws.membership;
        const room = membership && rooms.get(membership.code);
        if (!room) {
          send(ws, { type: 'error', message: 'You are not in a room.' });
          return;
        }
        if (!room.seats[1] || !room.seats[2]) {
          send(ws, { type: 'error', message: 'Waiting for a second player to join.' });
          return;
        }
        if (room.state.turn !== membership.seat) {
          send(ws, { type: 'error', message: 'It is not your turn yet.' });
          return;
        }
        if (!dropFour(room.state, msg.col)) {
          send(ws, { type: 'error', message: 'That column cannot be played.' });
          return;
        }
        room.updatedAt = Date.now();
        broadcast(room);
        return;
      }

      if (msg.type === 'restart') {
        const membership = ws.membership;
        const room = membership && rooms.get(membership.code);
        if (!room) {
          send(ws, { type: 'error', message: 'You are not in a room.' });
          return;
        }
        room.state = newFour();
        room.updatedAt = Date.now();
        broadcast(room);
        return;
      }

      if (msg.type === 'leave') {
        detach(ws);
        return;
      }

      send(ws, { type: 'error', message: 'Unknown action.' });
    });

    ws.on('close', () => detach(ws));
  });

  const timer = setInterval(() => {
    const cutoff = Date.now() - ROOM_IDLE_MS;
    for (const [code, room] of rooms) {
      const anyConnected = [1, 2].some((seat) => room.seats[seat]?.ws?.readyState === 1);
      if (!anyConnected && room.updatedAt < cutoff) rooms.delete(code);
    }
  }, cleanupIntervalMs);
  timer.unref();

  server.on('close', () => clearInterval(timer));

  return { server, wss, rooms };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';
  const { server } = createAppServer();
  server.listen(port, host, () => {
    console.log(`Bored Games running at http://localhost:${port}`);
  });
}

module.exports = { createAppServer };
