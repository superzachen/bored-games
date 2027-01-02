const test = require('node:test');
const assert = require('node:assert/strict');

globalThis.BoardGameRules = require('../game-rules.js');
globalThis.MonopolyLocations = require('../monopoly-locations.js');
globalThis.TycoonRules = require('../tycoon-rules.js');
require('../vendor/chess.js');
require('../classic-canvas.js');
require('../board-canvas.js');
require('../tycoon-ui.js');
globalThis.GameSfx = { play() {} };
globalThis.Path2D = class {};

// Exercise the same scene controls as the Canvas without a graphics dependency.
function mount(game, state, online) {
  const scene = game === 'tycoon' ? TycoonUI.create() : ClassicCanvas.create(game);
  const controls = new Map(), sent = [];
  function noop() {}
  const ui = {
    c: new Proxy({ measureText: label => ({ width: label.length * 60 }) }, { get: (target, key) => target[key] ?? noop }), reduced: { matches: true },
    rect: (x, y, w, h) => ({ x, y, w, h }), clamp: (n, a, b) => Math.min(b, Math.max(a, n)),
    circle: noop, text: noop, gradient: noop, box: noop, request: noop, wrap: (_, r) => r.y + 18,
    hit(r, label, action) { if (action) controls.set(label, { r, action }); },
    button(r, label, action) { ui.hit(r, label, action); },
    row(r, items) { for (const item of items) ui.button(r, ...item); },
  };
  const ctx = {
    state, online, notice: {}, chessMeta: {}, seatDisplayName: i => 'Player ' + i,
    sendOnline: msg => sent.push(msg), rerender: sync, restartGame: noop,
  };
  function paint() {
    controls.clear();
    scene.paint(ui, ctx, ui.rect(8, 52, 374, 785), 0);
  }
  function sync() { scene.sync(ctx, ui); paint(); }
  function find(prefix) { return [...controls.keys()].find(label => label.startsWith(prefix)); }
  function choose(...prefixes) {
    for (const prefix of prefixes) {
      const key = find(prefix);
      assert.ok(key, 'Expected control ' + prefix + ' in ' + ui.status);
      controls.get(key).action();
      paint();
    }
  }
  sync();
  return { scene, ui, sync, choose, controls, find, sent };
}

test('Chess drag defers promotion and honors the chosen piece', () => {
  const state = new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');
  const view = mount('chess', state);
  view.scene.drop(8, 0);
  assert.equal(state.get('a7').type, 'p');
  assert.match(view.ui.status, /Promote/);
  view.choose('Knight');
  assert.equal(state.get('a8').type, 'n');
  assert.match(view.ui.status, /Insufficient/);
  assert.ok(view.find('Rematch'));
});

test('Black sees a rotated board, submits algebraic moves and cannot play offline', () => {
  const state = new Chess();
  state.move('e4');
  const online = { seat: 2, room: { ready: true, players: [] } };
  const view = mount('chess', state, online);
  const pos = key => view.controls.get(view.find(key)).r;
  assert.ok(pos('a8').x > pos('h1').x && pos('a8').y > pos('h1').y);
  view.choose('e7', 'e5');
  assert.equal(view.sent[0].from, 'e7');
  assert.equal(view.sent[0].to, 'e5');
  assert.equal(state.turn(), 'b');
  online.connection = 'offline';
  view.sync();
  view.scene.drop(12, 28);
  assert.equal(view.sent.length, 1);
  assert.equal(view.controls.size, 0);
});

test('Checkers keeps a multi-jump selected until the capture chain ends', () => {
  const state = BoardGameRules.newCheckers();
  state.board.fill(0);
  state.board[40] = 1;
  state.board[33] = state.board[19] = -1;
  const view = mount('checkers', state);
  view.choose('a3', 'c5');
  assert.match(view.ui.status, /Continue jump/);
  assert.match(view.find('e7'), /legal move/);
  view.choose('e7');
  assert.equal(state.winner, 1);
  assert.ok(view.find('Rematch'));
});

test('Four in a Row uses full-column targets and stops accepting discs on a win', () => {
  const view = mount('four', BoardGameRules.newFour());
  const { r } = view.controls.get(view.find('Column 1'));
  assert.equal(Math.round(r.h / r.w), 6);
  view.choose(...[1, 2, 1, 2, 1, 2, 1].map(i => 'Column ' + i));
  assert.match(view.ui.status, /Gold wins/);
  assert.deepEqual([...view.controls.keys()], ['Rematch']);
});

test('Monopoly cash reserves change and balances every tray', () => {
  assert.deepEqual(TycoonUI.breakDownBills(1500).map(({ value, count }) => [value, count]),
    [[500, 2], [100, 4], [50, 1], [20, 1], [10, 2], [5, 1], [1, 5]]);
  for (const cash of [0, 1, 4, 5, 19, 49, 99, 100, 205, 499, 500, 999, 1499, 1501, 2000, 123456]) {
    const bills = TycoonUI.breakDownBills(cash);
    assert.equal(bills.reduce((sum, b) => sum + b.value * b.count, 0), cash);
    assert.ok(bills.every(b => Number.isInteger(b.count) && b.count >= 0));
    if (cash >= 1000) assert.ok(bills.every(b => b.count > 0));
  }
});

test('City Tycoon deed actions and two-sided trade use the authoritative local rules', () => {
  const state = TycoonRules.newTycoon(2, { phase: 'manage' });
  state.owners[1] = state.owners[3] = 0;
  state.owners[8] = 1;
  const view = mount('tycoon', state);
  view.choose('Inspect ' + TycoonRules.TYCOON_BOARD[1].name, 'House', 'Back');
  assert.equal(state.houses[1], 1);
  view.choose('Trade', '+100', 'Ask', 'Choose properties', TycoonRules.TYCOON_BOARD[8].name, 'Done', 'Send offer');
  assert.deepEqual(state.trade.requestProps, [8]);
  assert.equal(state.owners[8], 1);
  view.choose('Accept');
  assert.equal(state.trade, null);
  assert.equal(state.owners[8], 0);
  assert.equal(state.players[1].cash, 1600);
  view.choose('Inspect ' + TycoonRules.TYCOON_BOARD[8].name, 'Mortgage', 'Redeem $55', 'Back', 'End turn');
  assert.equal(state.players[0].cash, 1345);
  assert.equal(state.turn, 1);
});
