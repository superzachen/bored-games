const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const rules = require('../rummikub-rules.js');

// Capture the model passed to the painter, without browser or network dependencies.
function table(state, online = null) {
  let model;
  const sounds = [], sent = [];
  const sandbox = {
    RummikubRules: rules,
    RummikubCanvas: { create: () => ({ update: next => { model = next; } }) },
    GameSfx: { play: name => sounds.push(name) },
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../rummikub-ui.js'), 'utf8'), sandbox);
  const ctx = {
    state, online, notice: {}, seatDisplayName: n => 'Player ' + n,
    sendOnline: msg => sent.push(msg), rerender: () => sandbox.RummikubUI.render(ctx),
  };
  ctx.rerender();
  return { ctx, sounds, sent, view: () => model };
}

test('local Canvas draw hides the tile before the next player reveals their rack', () => {
  const state = rules.newRummikub(2);
  const { view, sounds } = table(state);
  const next = state.pool.at(-1);
  view().act('draw');
  assert.equal(view().privateDraw.id, next.id);
  assert.equal(view().curtain, true);
  assert.equal(view().rack.length, 0);
  view().act('reveal');
  assert.equal(view().curtain, true);
  assert.equal(view().rack.length, 0);
  view().act('pass-device');
  assert.equal(view().privateDraw, null);
  view().act('reveal');
  assert.equal(view().viewer, 1);
  assert.equal(view().fresh, undefined);
  assert.equal(view().rack.length, 14);
  assert.deepEqual(sounds, ['tileDraw', 'tileSwish']);
});

test('Canvas placement, undo, return, commit and final scores use the real rules', () => {
  const state = rules.newRummikub(2);
  const run = rules.createTileDeck().filter(t => t.color === 'red' && t.number >= 11).slice(0, 3);
  state.racks[0] = run;
  const { view } = table(state);
  view().act('place', run[0].id, -1);
  view().act('return', run[0].id);
  assert.equal(view().table.length, 0);
  view().act('undo');
  view().act('place', run[1].id, 0, 'end');
  view().act('place', run[2].id, 0, 'end');
  assert.equal(view().valid, true);
  assert.equal(state.table.length, 0);
  view().act('commit');
  assert.equal(view().over, true);
  assert.equal(view().seats[0].winner, true);
});

test('Canvas place supports inserting into the middle of a set and reordering within a set', () => {
  const state = rules.newRummikub(2);
  const tiles = [
    { id: 1, color: 'red', number: 4, joker: false },
    { id: 2, color: 'red', number: 6, joker: false },
    { id: 3, color: 'red', number: 5, joker: false },
  ];
  state.racks[0] = tiles;
  const { view } = table(state);
  view().act('place', 1, -1);
  view().act('place', 2, 0, 'end');
  // Insert Red 5 right between Red 4 and Red 6 at index 1
  view().act('place', 3, 0, 1);
  assert.deepEqual(Array.from(view().table[0].tiles, t => t.number), [4, 5, 6]);
  assert.equal(view().table[0].result.valid, true);
});

test('a lost connection preserves the draft and blocks submissions until rejoined', () => {
  const state = rules.sanitizeRummikubState(rules.newRummikub(2), 0);
  const online = { seat: 1, room: { ready: true, players: [{ connected: true }, { connected: true }] } };
  const { ctx, view, sent } = table(state, online);
  const id = view().rack[0].id;
  view().act('place', id, -1);
  const oldControls = view();
  online.connection = 'reconnecting';
  ctx.notice.textContent = 'Reconnecting…';
  oldControls.act('draw');
  ctx.rerender();
  assert.equal(view().mine, false);
  assert.equal(ctx.notice.textContent, 'Reconnecting…');
  online.connection = 'offline';
  ctx.rerender();
  let retries = 0;
  ctx.retry = () => retries++;
  view().act('commit');
  view().act('retry');
  assert.equal(retries, 1);
  assert.equal(sent.length, 0);
  ctx.online = { ...online, connection: undefined };
  ctx.rerender();
  assert.equal(view().mine, true);
  assert.equal(view().table[0].tiles[0].id, id);
});

test('Canvas online draw waits for server state, plays once and keeps the tile private', () => {
  const state = rules.newRummikub(2);
  const clients = [0, 1].map(i => table(rules.sanitizeRummikubState(state, i), {
    seat: i + 1, room: { ready: true, players: [{ connected: true }, { connected: true }] },
  }));
  clients[0].view().act('draw');
  assert.equal(clients[0].sent[0].kind, 'draw');
  assert.equal(clients[0].sounds.length, 0);
  rules.drawTile(state, 0);
  clients.forEach(({ ctx, view, sounds }, i) => {
    ctx.state = rules.sanitizeRummikubState(state, i);
    ctx.rerender();
    ctx.rerender();
    assert.deepEqual(sounds, ['tileDraw']);
    assert.equal(view().fresh?.id, i === 0 ? state.lastAction.tile.id : undefined);
    assert.equal(view().mine, i === 1);
    assert.equal(view().seats[1 - i].tiles, null);
  });
});
