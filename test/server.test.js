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

test('Five-seat Trekking rooms enforce placement and turn phases and redact hands and stamps on every egress', async () => {
  const { routesFrom } = require('../trekking-rules.js');
  const app = await startTestServer();
  try {
    const clients = await Promise.all(Array.from({ length: 5 }, () => connectClient(app.wsUrl)));
    const [host, guest] = clients;
    const joined = client => client.next(m => m.type === 'joined');
    const next = (client, n) => client.next(m => m.type === 'state' && m.room.state.revision === n);
    function privateView(room, seat, counts) {
      assert.equal(room.game, 'trekking');
      assert.deepEqual(room.state.players.map(p => p.handCount), counts);
      assert.deepEqual(room.state.players.map(p => p.hand.length), counts.map((n, i) => i === seat ? n : 0));
      for (const pile of ['deck', 'discard', 'tourDeck']) assert.equal(room.state[pile], undefined);
      assert.deepEqual(room.state.regionTokens, Array(6).fill(null));
    }
    host.send({ type: 'create', game: 'trekking', maxPlayers: 5, playerName: 'Ada' });
    const created = await joined(host);
    const code = created.code, hands = [3, 3, 3, 3, 3];
    assert.equal(created.room.ready, false);
    privateView(created.room, 0, hands);
    host.send({ type: 'move', kind: 'start', to: 'na' });
    assert.match((await host.next(m => m.type === 'error')).message, /Waiting/);
    let last;
    for (const [i, client] of clients.slice(1).entries()) {
      client.send({ type: 'join', code, playerName: 'Guest ' + (i + 1) });
      last = await joined(client);
      privateView(last.room, i + 1, hands);
    }
    assert.equal(last.seat, 5);
    assert.equal(last.room.ready, true);
    guest.send({ type: 'move', kind: 'start', to: 'sa' });
    assert.match((await guest.next(m => m.type === 'error')).message, /not your turn/);
    const airports = ['na', 'sa', 'eu', 'as', 'af'];
    for (const [i, client] of clients.entries()) {
      client.send({ type: 'move', kind: 'start', to: airports[i], revision: i });
      const [snapshot] = await Promise.all([next(host, i + 1), next(clients[4], i + 1)]);
      assert.equal(snapshot.room.state.players[i].at, airports[i]);
    }
    host.send({ type: 'move', kind: 'skip', revision: 5 });
    const first = (await next(host, 6)).room.state;
    const payment = first.players[0].hand[0], path = [...routesFrom(first, 0, payment.value).values()][0];
    assert.ok(path);
    host.send({ type: 'move', kind: 'move', to: path.at(-1), cards: [payment.id], path, revision: 6 });
    assert.equal((await next(host, 7)).room.state.phase, 'choose');
    host.send({ type: 'move', kind: 'draw', card: 'blind', revision: 7 });
    const views = await Promise.all(clients.map(c => next(c, 8)));
    for (const [seat, view] of views.entries()) privateView(view.room, seat, hands);
    const secret = views[0].room.state.players[0].hand.at(-1).id;
    assert.ok(!JSON.stringify(views[4].room.state).includes(`"${secret}"`));
    assert.deepEqual(views[4].room.state.last, { kind: 'draw', player: 0 });
    host.send({ type: 'move', kind: 'draw', card: 'blind', revision: 7 });
    assert.match((await host.next(m => m.type === 'error')).message, /changed/);
    host.send({ type: 'move', kind: 'draw', card: 'blind', revision: 8 });
    assert.equal((await next(guest, 9)).room.state.turn, 1);
    await clients[4].close();
    const reconnect = await connectClient(app.wsUrl);
    reconnect.send({ type: 'join', code, token: last.token });
    const resumed = await joined(reconnect);
    assert.equal(resumed.seat, 5);
    privateView(resumed.room, 4, [4, 3, 3, 3, 3]);
    assert.deepEqual(resumed.room.state.players[4].hand, last.room.state.players[4].hand);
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

test('Namiji online room syncs turns, enforces furthest-back movement, and redacts Sacred Rocks per seat', async () => {
  const app = await startTestServer();
  try {
    const p1 = await connectClient(app.wsUrl);
    const p2 = await connectClient(app.wsUrl);
    p1.send({ type: 'create', game: 'namiji', maxPlayers: 2, playerName: 'Hana' });
    const created = await p1.next((m) => m.type === 'joined');
    assert.equal(created.room.game, 'namiji');
    assert.equal(created.room.ready, false);
    assert.equal(created.room.state.fishBag, undefined);
    assert.equal(created.room.state.sacredRockDeck, undefined);
    assert.equal(created.room.state.offeringDeck, undefined);
    assert.equal(created.room.state.fishBagCount, 47);
    assert.equal(created.room.state.school.length, 1);
    assert.equal(created.room.state.netDeck, undefined);
    assert.equal(created.room.state.docks.length, 3);
    assert.equal(created.room.state.players[0].offeringsRemaining, 4);

    // Pin the randomized fleet for this seat-specific privacy scenario.
    const game = app.rooms.get(created.code).state;
    game.players[0].slot = 2;
    game.players[1].slot = 1;
    game.neutral.slot = 0;
    game.turn = 0;
    game.movingNeutral = false;
    p2.send({ type: 'join', code: created.code, playerName: 'Kenji' });
    const joined2 = await p2.next((m) => m.type === 'joined');
    assert.equal(joined2.room.ready, true);
    await p1.next((m) => m.type === 'state' && m.room.ready);

    // Out-of-turn sail is rejected
    p2.send({ type: 'move', kind: 'sail', to: 2, revision: 0 });
    const err = await p2.next((m) => m.type === 'error');
    assert.match(err.message, /not your turn/i);
    // Player 1 sails to Sacred Rock (stop 8) -> offered cards visible ONLY to Player 1
    p1.send({ type: 'move', kind: 'sail', to: 8, revision: 0 });

    const [s1, s2] = await Promise.all([
      p1.next((m) => m.type === 'state' && m.room.state.revision === 1),
      p2.next((m) => m.type === 'state' && m.room.state.revision === 1),
    ]);
    assert.equal(s1.room.state.phase, 'sacred_rock');
    assert.equal(s1.room.state.pending.offered.length, 2);
    assert.equal(s2.room.state.pending.offered, null);
    assert.equal(s2.room.state.pending.offeredCount, 2);
    for (const card of s1.room.state.pending.offered) {
      assert.ok(!JSON.stringify(s2).includes(card.name));
    }

    // Player 1 picks a Sacred Rock card -> kept card stays strictly private from Player 2
    const picked = s1.room.state.pending.offered[0];
    p1.send({ type: 'move', kind: 'pickSacred', cardId: picked.id, revision: 1 });
    const [a1, a2] = await Promise.all([
      p1.next((m) => m.type === 'state' && m.room.state.revision === 2),
      p2.next((m) => m.type === 'state' && m.room.state.revision === 2),
    ]);
    assert.equal(a1.room.state.players[0].sacredRocks.length, 1);
    assert.equal(a1.room.state.players[0].sacredRocks[0].id, picked.id);
    assert.equal(a2.room.state.players[0].sacredRocks.length, 0);
    assert.equal(a2.room.state.players[0].sacredRockCount, 1);
    assert.ok(!JSON.stringify(a2.room.state).includes(picked.name));
    assert.equal(a2.room.state.turn, 1);

    // Stale revision is rejected
    p2.send({ type: 'move', kind: 'sail', to: 2, revision: 1 });
    const revErr = await p2.next((m) => m.type === 'error');
    assert.match(revErr.message, /changed/i);
    // Player 2 sails to Dolphin. The leading player now steers Neutral.
    p2.send({ type: 'move', kind: 'sail', to: 1, revision: 2 });

    const [b1, b2] = await Promise.all([
      p1.next((m) => m.type === 'state' && m.room.state.revision === 3),
      p2.next((m) => m.type === 'state' && m.room.state.revision === 3),
    ]);
    assert.equal(b2.room.state.turn, 0);
    assert.equal(b2.room.state.movingNeutral, true);
    assert.equal(b1.room.state.players[1].panoramas.dolphin, 1);

    // Reconnect retains private Sacred Rock for Player 1
    await p1.close();
    const p1Back = await connectClient(app.wsUrl);
    p1Back.send({ type: 'join', code: created.code, token: created.token });
    const resumed = await p1Back.next((m) => m.type === 'joined');
    assert.equal(resumed.seat, 1);
    assert.equal(resumed.room.state.players[0].sacredRocks[0].id, picked.id);

    await Promise.all([p1Back.close(), p2.close()]);
  } finally {
    await app.close();
  }
});
