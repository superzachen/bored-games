const { test } = require('node:test');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { WebSocket } = require('ws');
const { createAppServer } = require('../server.js');

function startTestServer() {
  const { server, wss, rooms } = createAppServer();
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        wsUrl: `ws://127.0.0.1:${port}/ws`,
        rooms,
        close: () => new Promise((done) => {
          for (const client of wss.clients) client.terminate();
          wss.close(() => server.close(done));
        }),
      });
    });
  });
}

function connectClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const queue = [];
    const waiters = [];

    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw));
      if (waiters.length) waiters.shift()(msg);
      else queue.push(msg);
    });

    ws.once('open', () => {
      resolve({
        ws,
        send: (payload) => ws.send(JSON.stringify(payload)),
        next: (predicate) => new Promise((done, fail) => {
          const timer = setTimeout(() => fail(new Error('Timed out waiting for message')), 2000);
          function check(msg) {
            if (!predicate || predicate(msg)) {
              clearTimeout(timer);
              done(msg);
            } else {
              waiters.push(check);
            }
          }
          while (queue.length) {
            const msg = queue.shift();
            if (!predicate || predicate(msg)) {
              clearTimeout(timer);
              done(msg);
              return;
            }
          }
          waiters.push(check);
        }),
        close: () => new Promise((done) => {
          if (ws.readyState === WebSocket.CLOSED) return done();
          ws.once('close', done);
          ws.close();
        }),
      });
    });
    ws.once('error', reject);
  });
}

test('the PWA installs a complete shell and serves offline invites without caching private URLs', async () => {
  const app = await startTestServer();
  try {
    const source = await (await fetch(app.baseUrl + '/sw.js')).text();
    const listeners = {};
    const assets = new Map();
    const sandbox = {
      URL, Request,
      self: { location: new URL(app.baseUrl), addEventListener: (key, fn) => { listeners[key] = fn; } },
      caches: {
        open: async () => ({
          async addAll(requests) {
            for (const request of requests) {
              assert.match(request.integrity, /^sha256-/);
              const response = await fetch(request);
              assert.ok(response.ok);
              assets.set(new URL(request.url).pathname, await response.text());
            }
          },
        }),
        match: async path => assets.get(path),
      },
    };
    vm.runInNewContext(source, sandbox);
    let install;
    listeners.install({ waitUntil: promise => { install = promise; } });
    await install;
    const offline = path => {
      let result;
      listeners.fetch({ request: new Request(app.baseUrl + path), respondWith: promise => { result = promise; } });
      return result;
    };
    const home = await offline('/?room=ABC123');
    assert.match(home, /game-canvas/);
    for (const [, script] of home.matchAll(/<script src="([^"]+)"/g)) assert.ok(await offline('/' + script));
    assert.equal(offline('/health'), undefined);
    assert.equal(offline('/ws'), undefined);
    assert.ok(!assets.has('/?room=ABC123'));
  } finally {
    await app.close();
  }
});

test('HTTP server serves static app files, health endpoint, and blocks server source', async () => {
  const app = await startTestServer();
  try {
    const home = await fetch(app.baseUrl);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /Bored Games/);

    const manifest = await fetch(app.baseUrl + '/manifest.webmanifest');
    assert.match(manifest.headers.get('content-type'), /manifest\+json/);
    const { icons, display } = await manifest.json();
    assert.equal(display, 'standalone');
    for (const icon of [...icons, { src: '/icons/apple-touch-icon.png', sizes: '180x180' }]) {
      const file = await fetch(app.baseUrl + icon.src);
      assert.ok(file.ok);
      if (icon.sizes !== 'any') {
        const png = Buffer.from(await file.arrayBuffer());
        assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes);
      }
    }
    const worker = await fetch(app.baseUrl + '/sw.js');
    assert.match(worker.headers.get('content-type'), /javascript/);

    const health = await fetch(`${app.baseUrl}/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true, rooms: 0 });

    const blocked = await fetch(`${app.baseUrl}/server.js`);
    assert.equal(blocked.status, 404);
  } finally {
    await app.close();
  }
});

test('Two players can create, join, play Four in a Row, reconnect, and rematch', async () => {
  const app = await startTestServer();
  try {
    const p1 = await connectClient(app.wsUrl);
    p1.send({ type: 'create', game: 'four', name: 'Family Night', playerName: 'Alex' });
    const created = await p1.next((m) => m.type === 'joined');
    assert.match(created.code, /^[A-Z0-9]{6}$/);
    assert.equal(created.seat, 1);
    assert.equal(created.room.ready, false);
    assert.equal(created.room.name, 'Family Night');

    // Cannot move before opponent joins
    p1.send({ type: 'move', col: 0 });
    const waitErr = await p1.next((m) => m.type === 'error');
    assert.match(waitErr.message, /Waiting for all players/);

    // Player 2 joins with the code
    const p2 = await connectClient(app.wsUrl);
    p2.send({ type: 'join', code: created.code, playerName: 'Sam' });
    const joined2 = await p2.next((m) => m.type === 'joined');
    assert.equal(joined2.seat, 2);
    assert.equal(joined2.room.ready, true);
    const p1Ready = await p1.next((m) => m.type === 'state' && m.room.ready);
    assert.equal(p1Ready.room.players[1].name, 'Sam');

    // Third player is rejected because the room is full
    const p3 = await connectClient(app.wsUrl);
    p3.send({ type: 'join', code: created.code });
    const fullErr = await p3.next((m) => m.type === 'error');
    assert.equal(fullErr.code, 'ROOM_FULL');
    await p3.close();

    // Player 2 cannot move out of turn
    p2.send({ type: 'move', col: 0 });
    const turnErr = await p2.next((m) => m.type === 'error');
    assert.match(turnErr.message, /not your turn/i);

    // Play a winning sequence for Player 1: columns 0,0,1,1,2,2,3
    const moves = [
      [p1, 0], [p2, 0],
      [p1, 1], [p2, 1],
      [p1, 2], [p2, 2],
      [p1, 3],
    ];
    let lastState;
    for (const [player, col] of moves) {
      player.send({ type: 'move', col });
      const [s1, s2] = await Promise.all([
        p1.next((m) => m.type === 'state'),
        p2.next((m) => m.type === 'state'),
      ]);
      assert.deepEqual(s1.room.state, s2.room.state);
      lastState = s1.room.state;
    }
    assert.equal(lastState.winner, 1);
    assert.equal(lastState.line.length, 4);

    // Player 1 refreshes / reconnects with their token and keeps seat 1 + board state
    await p1.close();
    const p2SawDrop = await p2.next((m) => m.type === 'state');
    assert.equal(p2SawDrop.room.players[0].connected, false);

    const p1Again = await connectClient(app.wsUrl);
    p1Again.send({ type: 'join', code: created.code, token: created.token });
    const rejoined = await p1Again.next((m) => m.type === 'joined');
    assert.equal(rejoined.seat, 1);
    assert.equal(rejoined.room.state.winner, 1);
    const p2SawBack = await p2.next((m) => m.type === 'state');
    assert.equal(p2SawBack.room.players[0].connected, true);

    // Rematch resets the board for both players
    p2.send({ type: 'restart' });
    const [r1, r2] = await Promise.all([
      p1Again.next((m) => m.type === 'state'),
      p2.next((m) => m.type === 'state'),
    ]);
    assert.equal(r1.room.state.winner, null);
    assert.equal(r2.room.state.turn, 1);

    await Promise.all([p1Again.close(), p2.close()]);
  } finally {
    await app.close();
  }
});

test('Chess online room syncs legal moves, enforces turns, and detects checkmate', async () => {
  const app = await startTestServer();
  try {
    const white = await connectClient(app.wsUrl);
    white.send({ type: 'create', game: 'chess', playerName: 'WhitePlayer' });
    const created = await white.next((m) => m.type === 'joined');
    assert.equal(created.room.game, 'chess');

    const black = await connectClient(app.wsUrl);
    black.send({ type: 'join', code: created.code, playerName: 'BlackPlayer' });
    await black.next((m) => m.type === 'joined');
    await white.next((m) => m.type === 'state' && m.room.ready);

    // Black cannot move first
    black.send({ type: 'move', from: 'e7', to: 'e5' });
    const wrongTurn = await black.next((m) => m.type === 'error');
    assert.match(wrongTurn.message, /not your turn/i);

    // Fool's mate: f3, e5, g4, Qh4#
    const sequence = [
      [white, 'f2', 'f3'],
      [black, 'e7', 'e5'],
      [white, 'g2', 'g4'],
      [black, 'd8', 'h4'],
    ];
    let lastFen;
    for (const [player, from, to] of sequence) {
      player.send({ type: 'move', from, to });
      const [s1, s2] = await Promise.all([
        white.next((m) => m.type === 'state'),
        black.next((m) => m.type === 'state'),
      ]);
      assert.equal(s1.room.state.fen, s2.room.state.fen);
      assert.deepEqual(s1.room.state.last, { from, to });
      lastFen = s1.room.state.fen;
    }
    require('../vendor/chess.js');
    assert.equal(new Chess(lastFen).isCheckmate(), true);

    await Promise.all([white.close(), black.close()]);
  } finally {
    await app.close();
  }
});

test('Checkers online room syncs moves and rejects illegal moves', async () => {
  const app = await startTestServer();
  try {
    const red = await connectClient(app.wsUrl);
    red.send({ type: 'create', game: 'checkers' });
    const created = await red.next((m) => m.type === 'joined');

    const black = await connectClient(app.wsUrl);
    black.send({ type: 'join', code: created.code });
    await black.next((m) => m.type === 'joined');
    await red.next((m) => m.type === 'state' && m.room.ready);

    // Illegal move is rejected
    red.send({ type: 'move', from: 40, to: 0 });
    const badMove = await red.next((m) => m.type === 'error');
    assert.match(badMove.message, /not legal/i);

    // Legal opening move: 40 -> 33
    red.send({ type: 'move', from: 40, to: 33 });
    const [s1, s2] = await Promise.all([
      red.next((m) => m.type === 'state'),
      black.next((m) => m.type === 'state'),
    ]);
    assert.equal(s1.room.state.board[33], 1);
    assert.equal(s2.room.state.turn, -1);

    await Promise.all([red.close(), black.close()]);
  } finally {
    await app.close();
  }
});

test('Word Tiles online room supports 3 players, validates words, and advances rounds', async () => {
  const app = await startTestServer();
  try {
    const p1 = await connectClient(app.wsUrl);
    p1.send({ type: 'create', game: 'words', maxPlayers: 3, playerName: 'Ada' });
    const created = await p1.next((m) => m.type === 'joined');
    assert.equal(created.room.maxPlayers, 3);
    assert.equal(created.room.ready, false);

    const p2 = await connectClient(app.wsUrl);
    p2.send({ type: 'join', code: created.code, playerName: 'Ben' });
    const j2 = await p2.next((m) => m.type === 'joined');
    assert.equal(j2.seat, 2);
    assert.equal(j2.room.ready, false);
    await p1.next((m) => m.type === 'state');

    const p3 = await connectClient(app.wsUrl);
    p3.send({ type: 'join', code: created.code, playerName: 'Cam' });
    const j3 = await p3.next((m) => m.type === 'joined');
    assert.equal(j3.seat, 3);
    assert.equal(j3.room.ready, true);
    await Promise.all([
      p1.next((m) => m.type === 'state' && m.room.ready),
      p2.next((m) => m.type === 'state' && m.room.ready),
    ]);

    // Invalid word is rejected without advancing turn
    p1.send({ type: 'move', word: 'zzzzz' });
    const badWord = await p1.next((m) => m.type === 'error');
    assert.match(badWord.message, /rack|dictionary/i);

    // All three players pass to finish Round 1
    for (const player of [p1, p2, p3]) {
      player.send({ type: 'move', word: null });
      await Promise.all([
        p1.next((m) => m.type === 'state'),
        p2.next((m) => m.type === 'state'),
        p3.next((m) => m.type === 'state'),
      ]);
    }
    const room = app.rooms.get(created.code);
    assert.equal(room.state.round, 1);
    assert.equal(room.state.turn, 1);

    await Promise.all([p1.close(), p2.close(), p3.close()]);
  } finally {
    await app.close();
  }
});

test('City Tycoon online room supports host start, token selection, and synced dice rolls', async () => {
  const app = await startTestServer();
  try {
    const p1 = await connectClient(app.wsUrl);
    p1.send({ type: 'create', game: 'tycoon', maxPlayers: 4, playerName: 'Maya' });
    const created = await p1.next((m) => m.type === 'joined');
    assert.equal(created.room.game, 'tycoon');
    assert.equal(created.room.state.phase, 'lobby');

    const p2 = await connectClient(app.wsUrl);
    p2.send({ type: 'join', code: created.code, playerName: 'Leo' });
    await p2.next((m) => m.type === 'joined');
    await p1.next((m) => m.type === 'state' && m.room.ready);

    // Non-host cannot start the game
    p2.send({ type: 'move', kind: 'hostStart' });
    const hostErr = await p2.next((m) => m.type === 'error');
    assert.match(hostErr.message, /host/i);

    // Host starts -> enters token selection with 30s timer
    p1.send({ type: 'move', kind: 'hostStart' });
    const [t1, t2] = await Promise.all([
      p1.next((m) => m.type === 'state'),
      p2.next((m) => m.type === 'state'),
    ]);
    assert.equal(t1.room.state.phase, 'tokens');
    assert.equal(t2.room.state.players.length, 2);

    // Both players pick tokens -> timer shortens to 5s
    p1.send({ type: 'move', kind: 'pickToken', token: 'cat' });
    await Promise.all([p1.next((m) => m.type === 'state'), p2.next((m) => m.type === 'state')]);
    p2.send({ type: 'move', kind: 'pickToken', token: 'dino' });
    const [picked1] = await Promise.all([p1.next((m) => m.type === 'state'), p2.next((m) => m.type === 'state')]);
    assert.equal(picked1.room.state.tokenShortened, true);

    // Fast-forward room directly into roll phase to test dice sync without sleeping 5s
    const room = app.rooms.get(created.code);
    if (room.tokenTimer) clearTimeout(room.tokenTimer);
    room.state.phase = 'roll';
    room.state.tokenDeadline = null;

    // Player 2 cannot roll out of turn
    p2.send({ type: 'move', kind: 'roll' });
    const err = await p2.next((m) => m.type === 'error');
    assert.match(err.message, /not your turn/i);

    // Player 1 rolls and both receive identical state with dice and lastMove
    p1.send({ type: 'move', kind: 'roll' });
    const [s1, s2] = await Promise.all([
      p1.next((m) => m.type === 'state'),
      p2.next((m) => m.type === 'state'),
    ]);
    assert.deepEqual(s1.room.state, s2.room.state);
    assert.equal(Array.isArray(s1.room.state.dice), true);
    assert.equal(s1.room.state.rollSeq, 1);

    await Promise.all([p1.close(), p2.close()]);
  } finally {
    await app.close();
  }
});

test('Rummikub online room hides opponent racks, validates commits, and syncs draws', async () => {
  const app = await startTestServer();
  try {
    const p1 = await connectClient(app.wsUrl);
    p1.send({ type: 'create', game: 'rummikub', maxPlayers: 2, playerName: 'Nora' });
    const created = await p1.next((m) => m.type === 'joined');
    assert.equal(created.room.game, 'rummikub');
    assert.equal(created.room.state.racks[0].length, 14);
    assert.equal(created.room.state.racks[1], null);
    assert.equal(created.room.state.pool, undefined);
    assert.equal(created.room.state.poolCount, 84);

    const p2 = await connectClient(app.wsUrl);
    p2.send({ type: 'join', code: created.code, playerName: 'Eli' });
    const joined2 = await p2.next((m) => m.type === 'joined');
    assert.equal(joined2.room.ready, true);
    assert.equal(joined2.room.state.racks[0], null);
    assert.equal(joined2.room.state.racks[1].length, 14);
    await p1.next((m) => m.type === 'state' && m.room.ready);

    // Out-of-turn draw is rejected
    p2.send({ type: 'move', kind: 'draw' });
    const turnErr = await p2.next((m) => m.type === 'error');
    assert.match(turnErr.message, /not your turn/i);

    // Player 1 draws a tile -> rackCount becomes 15, turn advances to Player 2
    p1.send({ type: 'move', kind: 'draw' });
    const [d1, d2] = await Promise.all([
      p1.next((m) => m.type === 'state'),
      p2.next((m) => m.type === 'state'),
    ]);
    assert.equal(d1.room.state.racks[0].length, 15);
    assert.equal(d1.room.state.racks[1], null);
    assert.equal(d2.room.state.racks[0], null);
    assert.equal(d2.room.state.racks[1].length, 14);
    assert.equal(d1.room.state.poolCount, 83);
    assert.equal(d2.room.state.turn, 1);

    // Inject a known 30-point meld into Player 2's rack and verify commit
    const room = app.rooms.get(created.code);
    room.state.racks[1].push(
      { id: 201, color: 'red', number: 10, joker: false },
      { id: 202, color: 'blue', number: 10, joker: false },
      { id: 203, color: 'amber', number: 10, joker: false },
    );
    p2.send({ type: 'move', kind: 'commit', sets: [[201, 202, 203]] });
    const [c1, c2] = await Promise.all([
      p1.next((m) => m.type === 'state'),
      p2.next((m) => m.type === 'state'),
    ]);
    assert.equal(c1.room.state.table.length, 1);
    assert.equal(c1.room.state.melded[1], true);
    assert.equal(c2.room.state.turn, 0);

    await Promise.all([p1.close(), p2.close()]);
  } finally {
    await app.close();
  }
});

test('Trekking room enforces turns and redacts every other hand on join, broadcast and reconnect', async () => {
  const app = await startTestServer();
  try {
    const a = await connectClient(app.wsUrl);
    const b = await connectClient(app.wsUrl);
    const c = await connectClient(app.wsUrl);
    const joined = client => client.next(m => m.type === 'joined');
    const revision = (client, value) => client.next(m => m.type === 'state' && m.room.state.revision === value);
    const privateView = (room, seat, counts) => {
      assert.equal(room.game, 'trekking');
      assert.deepEqual(room.state.players.map(p => p.handCount), counts);
      assert.deepEqual(room.state.players.map(p => p.hand.length), counts.map((n, i) => i === seat ? n : 0));
      assert.equal(room.state.deck, undefined);
      assert.equal(room.state.tourDeck, undefined);
      assert.equal(room.state.discard, undefined);
    };
    a.send({ type: 'create', game: 'trekking', maxPlayers: 3, playerName: 'Ada' });
    const host = await joined(a);
    const { code } = host;
    assert.equal(host.room.ready, false);
    privateView(host.room, 0, [3, 3, 3]);
    a.send({ type: 'move', kind: 'draw', card: 'blind' });
    assert.match((await a.next(m => m.type === 'error')).message, /Waiting/);
    b.send({ type: 'join', code, playerName: 'Bert' });
    const guest = await joined(b);
    assert.equal(guest.room.ready, false);
    privateView(guest.room, 1, [3, 3, 3]);
    c.send({ type: 'join', code, playerName: 'Cora' });
    const last = await joined(c);
    assert.equal(last.room.ready, true);
    privateView(last.room, 2, [3, 3, 3]);
    b.send({ type: 'move', kind: 'draw', card: 'blind' });
    assert.match((await b.next(m => m.type === 'error')).message, /not your turn/);
    a.send({ type: 'move', kind: 'draw', card: 'blind', revision: 0 });
    const [hostDraw, guestDraw, lastDraw] = await Promise.all([a, b, c].map(client => revision(client, 1)));
    for (const [seat, message] of [hostDraw, guestDraw, lastDraw].entries()) privateView(message.room, seat, [4, 3, 3]);
    const secret = hostDraw.room.state.players[0].hand.at(-1).id;
    assert.ok(!JSON.stringify(guestDraw.room.state).includes(`"${secret}"`));
    assert.deepEqual(guestDraw.room.state.last, { kind: 'draw', player: 0 });
    a.send({ type: 'move', kind: 'draw', card: 'blind', revision: 0 });
    assert.match((await a.next(m => m.type === 'error')).message, /changed/);
    a.send({ type: 'move', kind: 'end', revision: 1 });
    assert.equal((await revision(b, 2)).room.state.turn, 1);
    await b.close();
    const reconnect = await connectClient(app.wsUrl);
    reconnect.send({ type: 'join', code, token: guest.token });
    const resumed = await joined(reconnect);
    assert.equal(resumed.seat, 2);
    privateView(resumed.room, 1, [4, 3, 3]);
    assert.deepEqual(resumed.room.state.players[1].hand, guest.room.state.players[1].hand);
  } finally {
    await app.close();
  }
});

test('GET /api/rooms/status reports live room metadata without leaking tokens', async () => {
  const app = await startTestServer();
  try {
    const p1 = await connectClient(app.wsUrl);
    p1.send({ type: 'create', game: 'rummikub', maxPlayers: 3, name: 'Family Night', playerName: 'Zach' });
    const created = await p1.next((m) => m.type === 'joined');

    const res = await fetch(`${app.baseUrl}/api/rooms/status?codes=${created.code},ZZZZZZ,bad`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control') || '', /no-store/);
    const body = await res.json();

    assert.equal(body.rooms[created.code].exists, true);
    assert.equal(body.rooms[created.code].game, 'rummikub');
    assert.equal(body.rooms[created.code].name, 'Family Night');
    assert.deepEqual(body.rooms[created.code].players, ['Zach']);
    assert.equal(body.rooms[created.code].maxPlayers, 3);
    assert.equal(body.rooms[created.code].connected, 1);
    assert.equal(body.rooms[created.code].token, undefined);
    assert.equal(body.rooms.ZZZZZZ.exists, false);
    assert.equal(body.rooms.BAD, undefined);

    await p1.close();
  } finally {
    await app.close();
  }
});
