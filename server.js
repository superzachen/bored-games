const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { WebSocketServer } = require('ws');
const { newCheckers, moveChecker, newFour, dropFour, newWords, playWord } = require('./game-rules.js');
const { newTycoon, startTokenSelect, pickToken, finalizeTokens, tycoonAction } = require('./tycoon-rules.js');
const { newRummikub, commitTurn: commitRummikubTurn, drawTile: drawRummikubTile, nudgeLuckyRack, sanitizeRummikubState } = require('./rummikub-rules.js');
const { newTrekking, trekkingAction, sanitizeTrekkingState } = require('./trekking-rules.js');
const { newNamiji, namijiAction, sanitizeNamijiState } = require('./namiji-rules.js');
const TrekkingMap = require('./trekking-map.js');
require('./vendor/chess.js');
require('./vendor/word-tiles-words.js');

const Chess = globalThis.Chess;
const WORD_DICTIONARY = new Set(globalThis.WORD_TILES_DICTIONARY);

const ROOT = __dirname;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_IDLE_MS = 30 * 60 * 1000;

const GAME_DEFAULTS = {
  chess: { title: 'Chess', minPlayers: 2, maxPlayers: 2 },
  checkers: { title: 'Checkers', minPlayers: 2, maxPlayers: 2 },
  four: { title: 'Four in a Row', minPlayers: 2, maxPlayers: 2 },
  words: { title: 'Word Tiles', minPlayers: 2, maxPlayers: 4 },
  tycoon: { title: 'Monopoly', minPlayers: 2, maxPlayers: 4 },
  rummikub: { title: 'Rummikub', minPlayers: 2, maxPlayers: 4 },
  trekking: { title: 'Trekking the World', minPlayers: 2, maxPlayers: 5 },
  namiji: { title: 'Namiji', minPlayers: 2, maxPlayers: 5 },
};

const STATIC_FILES = new Map([
  ['/', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/index.html', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/styles.css', { file: 'styles.css', type: 'text/css; charset=utf-8' }],
  ['/app.js', { file: 'app.js', type: 'application/javascript; charset=utf-8' }],
  ['/game-rules.js', { file: 'game-rules.js', type: 'application/javascript; charset=utf-8' }],
  ['/monopoly-locations.js', { file: 'monopoly-locations.js', type: 'application/javascript; charset=utf-8' }],
  ['/tycoon-rules.js', { file: 'tycoon-rules.js', type: 'application/javascript; charset=utf-8' }],
  ['/rummikub-rules.js', { file: 'rummikub-rules.js', type: 'application/javascript; charset=utf-8' }],
  ['/sfx.js', { file: 'sfx.js', type: 'application/javascript; charset=utf-8' }],
  ['/profile.js', { file: 'profile.js', type: 'application/javascript; charset=utf-8' }],
  ['/board-canvas.js', { file: 'board-canvas.js', type: 'application/javascript; charset=utf-8' }],
  ['/classic-canvas.js', { file: 'classic-canvas.js', type: 'application/javascript; charset=utf-8' }],
  ['/tycoon-ui.js', { file: 'tycoon-ui.js', type: 'application/javascript; charset=utf-8' }],
  ['/rummikub-canvas.js', { file: 'rummikub-canvas.js', type: 'application/javascript; charset=utf-8' }],
  ['/rummikub-ui.js', { file: 'rummikub-ui.js', type: 'application/javascript; charset=utf-8' }],
  ['/trekking-map.js', { file: 'trekking-map.js', type: 'application/javascript; charset=utf-8' }],
  ['/trekking-rules.js', { file: 'trekking-rules.js', type: 'application/javascript; charset=utf-8' }],
  ['/trekking-canvas.js', { file: 'trekking-canvas.js', type: 'application/javascript; charset=utf-8' }],
  ['/trekking-ui.js', { file: 'trekking-ui.js', type: 'application/javascript; charset=utf-8' }],
  ['/namiji-rules.js', { file: 'namiji-rules.js', type: 'application/javascript; charset=utf-8' }],
  ['/namiji-canvas.js', { file: 'namiji-canvas.js', type: 'application/javascript; charset=utf-8' }],
  ['/namiji-ui.js', { file: 'namiji-ui.js', type: 'application/javascript; charset=utf-8' }],
  ['/game-ui.js', { file: 'game-ui.js', type: 'application/javascript; charset=utf-8' }],
  ['/favicon.svg', { file: 'favicon.svg', type: 'image/svg+xml' }],
  ['/manifest.webmanifest', { file: 'manifest.webmanifest', type: 'application/manifest+json; charset=utf-8' }],
  ['/sw.js', { file: 'sw.js', type: 'application/javascript; charset=utf-8' }],
  ['/icons/icon-192.png', { file: 'icons/icon-192.png', type: 'image/png' }],
  ['/icons/icon-512.png', { file: 'icons/icon-512.png', type: 'image/png' }],
  ['/icons/apple-touch-icon.png', { file: 'icons/apple-touch-icon.png', type: 'image/png' }],
  ['/vendor/chess.js', { file: 'vendor/chess.js', type: 'application/javascript; charset=utf-8' }],
  ['/vendor/word-tiles-words.js', { file: 'vendor/word-tiles-words.js', type: 'application/javascript; charset=utf-8' }],
]);

// This explicit artwork set is served by HTTP and included in sw.js's injected SHELL.
const trekkingArt = [
  'atlas', 'tabletop', 'suitcase', 'airmail',
  ...['b', 'g', 'p', 'r', 'y'].map(color => 'trek-' + color),
  ...['postcards', 'crafts', 'clothing', 'figurines'].map(name => 'award-' + name),
  ...Object.values(TrekkingMap.nodes).filter(n => !n.airport).map(n => 'tour-' + n.id),
];
for (const name of trekkingArt) {
  const file = `assets/trekking/${name}.webp`;
  STATIC_FILES.set('/' + file, { file, type: 'image/webp' });
}

const namijiArt = [
  'board', 'tabletop', 'boat-deck', 'sacred-rock', 'shrimp', 'crab',
  ...Object.entries({ dolphin: 3, octopus: 4, whale: 5 }).flatMap(([animal, length]) =>
    Array.from({ length }, (_, i) => `panorama-${animal}-${i + 1}`)),
];
for (const name of namijiArt) {
  const file = `assets/namiji/${name}.webp`;
  STATIC_FILES.set('/' + file, { file, type: 'image/webp' });
}

// Bind each deployed worker to the exact public files it can serve offline.
// This also makes browsers notice updates when only a game script changed.
function buildWorker() {
  const shell = {};
  for (const [url, { file }] of STATIC_FILES) {
    if (url === '/sw.js') continue;
    const bytes = fs.readFileSync(path.join(ROOT, file));
    shell[url] = 'sha256-' + crypto.createHash('sha256').update(bytes).digest('base64');
  }
  const source = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const manifest = JSON.stringify(shell);
  const version = crypto.createHash('sha256').update(manifest).update(source).digest('hex');
  return `const CACHE_NAME = 'bored-games-${version}';\nconst SHELL = ${manifest};\n${source}`;
}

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

function isLuckySeat(room, seat) {
  return room.seats[seat]?.name === 'zachary';
}

function createInitialGame(game, maxPlayers) {
  if (game === 'chess') return { chess: new Chess(), last: null };
  if (game === 'checkers') return newCheckers();
  if (game === 'words') return newWords(maxPlayers);
  if (game === 'tycoon') return newTycoon(maxPlayers, { phase: 'lobby' });
  if (game === 'rummikub') return newRummikub(maxPlayers);
  if (game === 'trekking') return newTrekking(maxPlayers);
  if (game === 'namiji') return newNamiji(maxPlayers);
  return newFour();
}

function serializeState(room, viewerSeat = null) {
  if (room.game === 'chess') {
    return {
      fen: room.state.chess.fen(),
      last: room.state.last,
      threefold: room.state.chess.isThreefoldRepetition(),
    };
  }
  if (room.game === 'rummikub') {
    return sanitizeRummikubState(room.state, viewerSeat ? viewerSeat - 1 : -1);
  }
  if (room.game === 'trekking') return sanitizeTrekkingState(room.state, viewerSeat ? viewerSeat - 1 : -1);
  if (room.game === 'namiji') return sanitizeNamijiState(room.state, viewerSeat ? viewerSeat - 1 : -1);
  return room.state;
}

function seatNumbers(room) {
  return Array.from({ length: room.maxPlayers }, (_, i) => i + 1);
}

function isRoomReady(room) {
  if (room.game === 'tycoon') {
    const joined = seatNumbers(room).filter((seat) => Boolean(room.seats[seat])).length;
    return joined >= 2;
  }
  return seatNumbers(room).every((seat) => Boolean(room.seats[seat]));
}

function scheduleTokenTimer(room) {
  if (room.tokenTimer) {
    clearTimeout(room.tokenTimer);
    room.tokenTimer = null;
  }
  if (room.game !== 'tycoon' || room.state.phase !== 'tokens' || !room.state.tokenDeadline) return;
  const delay = Math.max(20, room.state.tokenDeadline - Date.now());
  room.tokenTimer = setTimeout(() => {
    room.tokenTimer = null;
    if (finalizeTokens(room.state)) {
      room.updatedAt = Date.now();
      broadcast(room);
    }
  }, delay);
  room.tokenTimer.unref();
}

function roomSnapshot(room, viewerSeat = null) {
  const seats = seatNumbers(room);
  return {
    code: room.code,
    name: room.name,
    game: room.game,
    maxPlayers: room.maxPlayers,
    ready: isRoomReady(room),
    players: seats.map((seat) => {
      const entry = room.seats[seat];
      return entry ? { seat, name: entry.name, connected: Boolean(entry.ws && entry.ws.readyState === 1) } : null;
    }),
    state: serializeState(room, viewerSeat),
  };
}

function broadcast(room, excludeWs = null) {
  const sharedPayload = ['rummikub', 'trekking', 'namiji'].includes(room.game) ? null : { type: 'state', room: roomSnapshot(room) };
  for (const seat of seatNumbers(room)) {
    const client = room.seats[seat]?.ws;
    if (client && client !== excludeWs) {
      send(client, sharedPayload || { type: 'state', room: roomSnapshot(room, seat) });
    }
  }
}

function applyMove(room, seat, msg) {
  if (room.game === 'four') {
    if (room.state.turn !== seat) return 'It is not your turn yet.';
    if (!dropFour(room.state, msg.col)) return 'That column cannot be played.';
    return null;
  }

  if (room.game === 'checkers') {
    const expectedSeat = room.state.turn === 1 ? 1 : 2;
    if (expectedSeat !== seat) return 'It is not your turn yet.';
    if (!moveChecker(room.state, msg.from, msg.to)) return 'That move is not legal.';
    return null;
  }

  if (room.game === 'chess') {
    const { chess } = room.state;
    if (chess.isGameOver()) return 'This match is over.';
    const expectedSeat = chess.turn() === 'w' ? 1 : 2;
    if (expectedSeat !== seat) return 'It is not your turn yet.';
    if (typeof msg.from !== 'string' || typeof msg.to !== 'string') return 'Invalid chess move.';
    const moveArg = { from: msg.from, to: msg.to };
    if (typeof msg.promotion === 'string' && ['q', 'r', 'b', 'n'].includes(msg.promotion)) {
      moveArg.promotion = msg.promotion;
    }
    try {
      const moved = chess.move(moveArg);
      room.state.last = { from: moved.from, to: moved.to };
      return null;
    } catch {
      return 'That move is not legal.';
    }
  }

  if (room.game === 'words') {
    if (room.state.over) return 'This match is over.';
    if (room.state.turn + 1 !== seat) return 'It is not your turn yet.';
    const input = msg.word === null ? null : typeof msg.word === 'string' ? msg.word : '';
    return playWord(room.state, input, WORD_DICTIONARY);
  }

  if (room.game === 'tycoon') {
    if (msg.kind === 'hostStart') {
      if (seat !== 1) return 'Only the host can start the game.';
      const joined = seatNumbers(room).filter((s) => Boolean(room.seats[s])).length;
      if (joined < 2) return 'Wait for at least one other player to join.';
      room.maxPlayers = joined;
      const err = startTokenSelect(room.state, joined, Date.now());
      if (!err) scheduleTokenTimer(room);
      return err;
    }
    if (msg.kind === 'pickToken') {
      const err = pickToken(room.state, seat - 1, msg.token ?? null, Date.now());
      if (!err) scheduleTokenTimer(room);
      return err;
    }
    return tycoonAction(room.state, msg, Math.random, seat - 1, { lucky: isLuckySeat(room, seat) });
  }

  if (room.game === 'rummikub') {
    if (msg.kind === 'draw') {
      return drawRummikubTile(room.state, seat - 1, { lucky: isLuckySeat(room, seat) });
    }
    if (msg.kind === 'commit') {
      return commitRummikubTurn(room.state, seat - 1, msg.sets);
    }
    return 'Unknown Rummikub action.';
  }

  if (room.game === 'trekking') return trekkingAction(room.state, msg, seat - 1);
  if (room.game === 'namiji') return namijiAction(room.state, msg, seat - 1);
  return 'Unsupported game.';
}

function createAppServer({ cleanupIntervalMs = 60_000 } = {}) {
  const rooms = new Map();
  const worker = buildWorker();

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

    if (url.pathname === '/api/rooms/status') {
      const rawCodes = (url.searchParams.get('codes') || '').split(',').map((c) => c.trim().toUpperCase()).filter((c) => /^[A-Z0-9]{6}$/.test(c));
      const unique = [...new Set(rawCodes)].slice(0, 10);
      const result = {};
      for (const code of unique) {
        const room = rooms.get(code);
        if (!room) {
          result[code] = { exists: false };
          continue;
        }
        const players = seatNumbers(room).map((s) => room.seats[s]?.name || null).filter(Boolean);
        const connected = seatNumbers(room).filter((s) => room.seats[s]?.ws?.readyState === 1).length;
        result[code] = {
          exists: true,
          code: room.code,
          game: room.game,
          name: room.name,
          ready: isRoomReady(room),
          maxPlayers: room.maxPlayers,
          players,
          connected,
          updatedAt: room.updatedAt,
        };
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ rooms: result }));
      return;
    }

    const entry = STATIC_FILES.get(url.pathname);
    if (!entry) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    if (entry.file === 'sw.js') {
      res.writeHead(200, { 'Content-Type': entry.type, 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : worker);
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

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384 });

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
        const game = Object.prototype.hasOwnProperty.call(GAME_DEFAULTS, msg.game) ? msg.game : 'four';
        const spec = GAME_DEFAULTS[game];
        const requestedPlayers = Number(msg.maxPlayers);
        const maxPlayers = Number.isInteger(requestedPlayers) && requestedPlayers >= spec.minPlayers && requestedPlayers <= spec.maxPlayers
          ? requestedPlayers
          : spec.minPlayers;

        detach(ws);
        const code = randomCode(rooms);
        const token = crypto.randomBytes(16).toString('hex');
        const seats = {};
        for (let s = 1; s <= maxPlayers; s++) seats[s] = null;
        seats[1] = { token, name: cleanText(msg.playerName, 'Player 1', 24), ws };

        const room = {
          code,
          name: cleanText(msg.name, spec.title, 40),
          game,
          maxPlayers,
          state: createInitialGame(game, maxPlayers),
          seats,
          updatedAt: Date.now(),
        };
        if (game === 'rummikub' && isLuckySeat(room, 1)) {
          nudgeLuckyRack(room.state, 0);
        }
        rooms.set(code, room);
        ws.membership = { code, seat: 1 };
        send(ws, { type: 'joined', code, seat: 1, token, room: roomSnapshot(room, 1) });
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
          for (const candidate of seatNumbers(room)) {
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
          send(ws, { type: 'joined', code, seat, token: seatEntry.token, room: roomSnapshot(room, seat) });
          broadcast(room, ws);
          return;
        }

        if (room.game === 'tycoon' && room.state.phase !== 'lobby') {
          send(ws, { type: 'error', code: 'ROOM_FULL', message: 'That game has already started.' });
          return;
        }

        const openSeat = seatNumbers(room).find((candidate) => !room.seats[candidate]);
        if (!openSeat) {
          send(ws, { type: 'error', code: 'ROOM_FULL', message: 'That room is already full.' });
          return;
        }

        const newToken = crypto.randomBytes(16).toString('hex');
        room.seats[openSeat] = { token: newToken, name: cleanText(msg.playerName, `Player ${openSeat}`, 24), ws };
        if (room.game === 'rummikub' && room.state.turnNumber === 1 && room.state.table.length === 0 && isLuckySeat(room, openSeat)) {
          nudgeLuckyRack(room.state, openSeat - 1);
        }
        room.updatedAt = Date.now();
        ws.membership = { code, seat: openSeat };
        send(ws, { type: 'joined', code, seat: openSeat, token: newToken, room: roomSnapshot(room, openSeat) });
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
        if (!isRoomReady(room)) {
          send(ws, { type: 'error', message: 'Waiting for all players to join.' });
          return;
        }
        const error = applyMove(room, membership.seat, msg);
        if (error) {
          send(ws, { type: 'error', message: error });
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
        if (room.tokenTimer) {
          clearTimeout(room.tokenTimer);
          room.tokenTimer = null;
        }
        room.state = createInitialGame(room.game, room.maxPlayers);
        if (room.game === 'rummikub') {
          for (const s of seatNumbers(room)) {
            if (isLuckySeat(room, s)) nudgeLuckyRack(room.state, s - 1);
          }
        }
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
      const anyConnected = seatNumbers(room).some((seat) => room.seats[seat]?.ws?.readyState === 1);
      if (!anyConnected && room.updatedAt < cutoff) {
        if (room.tokenTimer) clearTimeout(room.tokenTimer);
        rooms.delete(code);
      }
    }
  }, cleanupIntervalMs);
  timer.unref();

  server.on('close', () => {
    clearInterval(timer);
    for (const room of rooms.values()) {
      if (room.tokenTimer) clearTimeout(room.tokenTimer);
    }
  });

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
