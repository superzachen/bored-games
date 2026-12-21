const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nodes, regions, edges } = require('../trekking-map.js');
const {
  COLORS, JOURNEYS, TOURS, HAND_LIMIT, REGION_VP, newTrekking, routesFrom, tourPayment, journeyAvailable,
  trekkingAction, scoreGame, sanitizeTrekkingState,
} = require('../trekking-rules.js');

const random = () => 0.42;
const setup = (n = 2) => newTrekking(n, random);
const act = (s, kind, data) => trekkingAction(s, { kind, ...data }, s.turn, random);
const card = (value, color = 0, id = `test-${value}-${color}`) => ({ value, color, id });
const allTrek = s => [...s.deck, ...s.discard, ...s.market, ...s.players.flatMap(p => p.hand)].map(c => c.id).sort();

function prepareTour(s, id) {
  s.tourMarket[0] = id;
  s.tourDeck = s.tourDeck.filter(t => t !== id);
  const p = s.players[s.turn];
  p.at = id;
  p.hand = TOURS[id].cost.map((c, i) => card(i + 2, c, `payment-${i}`));
  return p;
}

test('Trekking setup connects all six regions and deals distinct starting seats and complete displays', () => {
  assert.equal(regions.length, 6);
  assert.equal(Object.keys(nodes).length, 36);
  assert.equal(edges.length, new Set(edges.map(ab => ab.slice().sort().join('-'))).size);
  const visited = new Set(['0hub']);
  for (const id of visited) for (const next of nodes[id].neighbors) {
    assert.ok(nodes[next].neighbors.includes(id));
    visited.add(next);
  }
  assert.equal(visited.size, Object.keys(nodes).length);
  for (const count of [2, 3, 4]) {
    const s = setup(count);
    assert.equal(s.players.length, count);
    assert.equal(new Set(s.players.map(p => p.at)).size, count);
    assert.equal(s.turn, 0);
    assert.equal(s.actions, 2);
    assert.equal(s.round, 1);
    for (const p of s.players) {
      assert.ok(nodes[p.at].airport);
      assert.equal(p.hand.length, 3);
      assert.deepEqual(p.suitcase, [0, 0, 0, 0]);
    }
    for (const n of Object.values(nodes)) {
      assert.equal(Object.hasOwn(s.souvenirs, n.id), !n.airport);
      assert.equal(Object.hasOwn(TOURS, n.id), !n.airport);
    }
    assert.deepEqual(COLORS.map((_, i) => Object.values(s.souvenirs).filter(c => c === i).length).sort(), [7, 7, 8, 8]);
    assert.equal(s.market.length, 5);
    assert.equal(s.tourMarket.length, 4);
    assert.deepEqual([...s.tourDeck, ...s.tourMarket].sort(), Object.keys(TOURS).sort());
    assert.equal(allTrek(s).length, 60);
    assert.equal(new Set(allTrek(s)).size, 60);
    for (let color = 0; color < COLORS.length; color++) for (let value = 1; value <= 5; value++) {
      assert.equal(allTrek(s).filter(id => id.startsWith(`${color}-${value}-`)).length, 6 - value);
    }
    assert.equal(new Set(s.journeys).size, 3);
    assert.ok(s.journeys.every(id => Object.hasOwn(JOURNEYS, id)));
  }
  assert.throws(() => setup(5), /2–4/);
});

test('Trek draws refill the market, recycle discards and respect the two-action budget', () => {
  const s = setup();
  const before = allTrek(s);
  s.discard.push(...s.deck.splice(0));
  const first = s.market[0];
  assert.match(act(s, 'draw', { card: 'not-in-market' }), /display/);
  assert.equal(act(s, 'draw', { card: first.id }), null);
  assert.ok(s.players[0].hand.includes(first));
  assert.equal(s.market.length, 5);
  assert.notEqual(s.market[0].id, first.id);
  assert.equal(s.discard.length, 0);
  assert.equal(act(s, 'draw', { card: 'blind' }), null);
  assert.equal(s.actions, 0);
  assert.match(act(s, 'draw', { card: 'blind' }), /No actions/);
  assert.equal(s.players[0].hand.length, 5);
  assert.deepEqual(allTrek(s), before);
});

test('End turn validates the 12-card cap and ignores forged or stale actions', () => {
  const s = setup();
  const before = allTrek(s);
  s.players[0].hand.push(...s.deck.splice(-10));
  const ids = s.players[0].hand.map(c => c.id);
  const untouched = structuredClone(s);
  assert.match(act(s, 'end', { cards: [ids[0], ids[0]] }), /exactly 1/);
  assert.match(act(s, 'end', { cards: ['fake'] }), /exactly 1/);
  assert.match(act(s, 'end'), /exactly 1/);
  assert.match(trekkingAction(s, { kind: 'end' }, 1), /not your turn/);
  assert.match(act(s, 'end', { cards: [ids[2]], revision: 4 }), /changed/);
  assert.deepEqual(s, untouched);
  assert.equal(act(s, 'end', { cards: [ids[2]], revision: 0 }), null);
  assert.equal(s.players[0].hand.length, HAND_LIMIT);
  assert.equal(s.discard[0].id, ids[2]);
  assert.equal(s.turn, 1);
  assert.equal(s.actions, 2);
  assert.deepEqual(allTrek(s), before);
});

test('Reachability requires exact distance, never repeats a stop and permits transit through occupied stops', () => {
  const s = setup();
  s.players[0].at = '0hub';
  s.players[1].at = '0ban';
  const one = routesFrom(s, 0, 1);
  assert.ok(!one.has('0ban'));
  assert.ok(!one.has('0can'));
  assert.ok(one.has('0nia'));
  const two = routesFrom(s, 0, 2);
  assert.deepEqual(two.get('0yel'), ['0hub', '0ban', '0yel']);
  assert.ok(!two.has('0hub'));
  assert.ok(!two.has('0ban'));
  // A tree-like cul-de-sac with its only inbound edge cannot be used to pad a route.
  assert.ok(!routesFrom(s, 0, 3).has('1hub'));
  for (let steps = 1; steps < 36; steps++) for (const [to, path] of routesFrom(s, 0, steps)) {
    assert.equal(path.at(-1), to);
    assert.equal(path.length, steps + 1);
    assert.equal(new Set(path).size, path.length);
    for (let j = 1; j < path.length; j++) assert.ok(nodes[path[j - 1]].neighbors.includes(path[j]));
  }
});

test('Movement spends multiple unique cards, only collects on landing and immediately awards the last cube bonus', () => {
  const s = setup();
  const p = s.players[0];
  p.at = '0hub';
  s.players[1].at = '5hub';
  p.hand = [card(1), card(1, 1)];
  const ids = p.hand.map(c => c.id);
  const cube = s.souvenirs['0yel'];
  const before = structuredClone(s);
  assert.match(act(s, 'move', { cards: [ids[0], ids[0]], to: '0yel' }), /exact distance/);
  assert.match(act(s, 'move', { cards: ids, to: '0hub' }), /exact distance/);
  assert.match(act(s, 'move', { cards: [ids[0]], to: '0can' }), /exact distance/);
  assert.deepEqual(s, before);
  assert.equal(act(s, 'move', { cards: ids, to: '0yel' }), null);
  assert.equal(p.suitcase[cube], 1);
  assert.equal(p.hand.length, 0);
  assert.equal(s.discard.length, 2);
  assert.equal(p.at, '0yel');
  assert.ok(Object.hasOwn(s.souvenirs, '0ban'));
  assert.ok(!Object.hasOwn(s.souvenirs, '0yel'));
  assert.equal(s.regionOwners[0], null);
  for (const id of ['0ban', '0nia', '0chi']) delete s.souvenirs[id];
  p.hand = [card(1)];
  assert.equal(act(s, 'move', { cards: ['test-1-0'], to: '0can' }), null);
  assert.equal(s.regionOwners[0], 0);
  assert.deepEqual(p.regions, [0]);
  assert.equal(scoreGame(s).scores[0].regions, REGION_VP);
});

test('Tours require the matching location and distinct cards for every color pip; refill and award the perk', () => {
  const s = setup(), id = '0ban'; // has a bonus draw
  const p = prepareTour(s, id);
  const [color] = TOURS[id].cost;
  const withCost = [...p.hand];
  p.hand.pop();
  assert.match(act(s, 'tour', { tour: id }), /required Trek colors/);
  p.hand = [...withCost, card(1, color, 'low')];
  assert.ok(tourPayment(p.hand, id).some(c => c.id === 'low'));
  p.at = '0hub';
  assert.match(act(s, 'tour', { tour: id }), /face-up Tour/);
  p.at = id;
  assert.match(act(s, 'tour', { tour: '0yel' }), /face-up Tour/);
  const next = s.tourDeck.at(-1), bonus = s.deck.at(-1);
  assert.equal(act(s, 'tour', { tour: id }), null);
  assert.deepEqual(p.tours, [id]);
  assert.equal(s.tourMarket[0], next);
  assert.equal(s.tourMarket.length, 4);
  assert.equal(scoreGame(s).scores[0].tours, TOURS[id].vp);
  assert.ok(p.hand.includes(bonus));
  assert.equal(p.hand.length, 2);
  assert.equal(s.discard.length, TOURS[id].cost.length);
});

test('Express Journey is exact, picks up a cube and is usable once per traveler', () => {
  const s = setup();
  s.journeys = ['express'];
  s.players[0].at = '0hub';
  s.players[1].at = '5hub';
  const hand = s.players[0].hand;
  assert.match(act(s, 'journey', { journey: 'express', to: '0hub' }), /exactly 2/);
  assert.equal(act(s, 'journey', { journey: 'express', to: '0can' }), null);
  assert.equal(s.players[0].at, '0can');
  assert.equal(s.players[0].hand, hand);
  assert.equal(s.players[0].suitcase.reduce((a, b) => a + b), 1);
  assert.match(act(s, 'journey', { journey: 'express', to: '0hub' }), /not available/);
  assert.ok(journeyAvailable(s, 1, 'express'));
});

test('Supplies, exchange and journal Journeys enforce availability and apply their effects', () => {
  const s = setup(), p = s.players[0];
  s.journeys = ['supplies', 'exchange', 'journal'];
  assert.ok(!journeyAvailable(s, 0, 'express'));
  assert.equal(act(s, 'journey', { journey: 'supplies' }), null);
  assert.equal(p.hand.length, 5);
  assert.match(act(s, 'journey', { journey: 'exchange', from: 0, to: 2 }), /not available/);
  p.suitcase = [2, 0, 0, 0];
  assert.match(act(s, 'journey', { journey: 'exchange', from: 0, to: 0 }), /different color/);
  assert.equal(act(s, 'journey', { journey: 'exchange', from: 0, to: 2 }), null);
  assert.deepEqual(p.suitcase, [1, 0, 1, 0]);
  assert.deepEqual(s.reserve, [3, 2, 1, 2]);
  assert.equal(act(s, 'end'), null);
  assert.equal(act(s, 'end'), null);
  assert.equal(act(s, 'journey', { journey: 'journal' }), null);
  assert.equal(scoreGame(s).scores[0].journeys, 2);
});

test('A fifth Tour sets the finale without skipping any turns in a four-seat round', () => {
  const s = setup(4), id = '2nor';
  assert.equal(act(s, 'end'), null);
  const p = prepareTour(s, id);
  p.tours = ['0ban', '0nia', '1igu', '5mil'];
  assert.equal(act(s, 'tour', { tour: id }), null);
  assert.deepEqual(s.finale, { player: 1, round: 1, reason: 'tours' });
  assert.equal(s.over, false);
  assert.equal(act(s, 'draw', { card: 'blind' }), null);
  assert.equal(act(s, 'end'), null);
  assert.equal(s.turn, 2);
  assert.equal(act(s, 'end'), null);
  assert.equal(s.turn, 3);
  assert.equal(s.over, false);
  assert.equal(act(s, 'end'), null);
  assert.equal(s.round, 1);
  assert.equal(s.turnNumber, 4);
  assert.equal(s.actions, 0);
  assert.equal(s.over, true);
  assert.deepEqual(s.winners, [1]);
  assert.match(act(s, 'end'), /over/);
});

test('The fifth emptied region and the last Tour-deck refill also trigger the final round', () => {
  const region = setup();
  region.regionOwners = [0, 0, 1, 1, null, null];
  region.souvenirs = { '4ang': 0, '5ulu': 2 };
  region.players[0].at = '4hub';
  region.players[0].hand = [card(1)];
  region.players[1].at = '2hub';
  assert.equal(act(region, 'move', { cards: ['test-1-0'], to: '4ang' }), null);
  assert.equal(region.finale.reason, 'regions');
  assert.equal(region.regionOwners[4], 0);
  const tour = setup();
  act(tour, 'end'); // last seat triggers, but may still finish its own turn
  prepareTour(tour, '3giz');
  tour.tourDeck = ['2acr'];
  assert.equal(act(tour, 'tour', { tour: '3giz' }), null);
  assert.equal(tour.tourMarket[0], '2acr');
  assert.equal(tour.finale.reason, 'deck');
  assert.equal(tour.over, false);
  assert.equal(act(tour, 'end'), null);
  assert.equal(tour.over, true);
  assert.equal(tour.turnNumber, 2);
});

test('Majority scoring shares occupied prizes, excludes zero totals and applies two-player prizes', () => {
  const s = setup(4);
  const cubes = [[3, 1, 0, 1], [3, 2, 0, 1], [1, 1, 0, 1], [0, 0, 4, 1]];
  s.players.forEach((p, i) => { p.suitcase = cubes[i]; });
  assert.deepEqual(scoreGame(s).scores.map(p => p.majorities), [[4, 1, 0, 2], [4, 5, 0, 2], [0, 1, 0, 2], [0, 0, 5, 2]]);
  const two = setup();
  two.players[0].suitcase = [3, 1, 0, 0];
  two.players[1].suitcase = [1, 1, 0, 4];
  assert.deepEqual(scoreGame(two).scores.map(p => p.majorities), [[5, 2, 0, 0], [0, 2, 0, 5]]);
});

test('Tiebreaks rank Tours then souvenir count, sharing a truly tied victory', () => {
  const s = setup();
  s.players[0].regions = [0];
  const five = Object.values(TOURS).find(t => t.vp === 5);
  s.players[1].tours = [five.id];
  assert.deepEqual(scoreGame(s).scores.map(p => p.total), [5, 5]);
  assert.deepEqual(scoreGame(s).winners, [1]);
  s.players[0].tours = [five.id];
  s.players[0].regions = [];
  s.players[0].suitcase = [0, 2, 0, 0];
  s.players[1].suitcase = [0, 0, 1, 0];
  assert.deepEqual(scoreGame(s).scores.map(p => p.total), [10, 10]);
  assert.deepEqual(scoreGame(s).winners, [0]);
  s.players[1].suitcase[2]++;
  assert.deepEqual(scoreGame(s).winners, [0, 1]);
});

test('Serialization exposes only the viewer hand and pile counts, including after a blind draw or finish', () => {
  const s = setup(3);
  assert.equal(act(s, 'draw', { card: 'blind' }), null);
  s.over = true;
  const view = sanitizeTrekkingState(s, 1), unseen = sanitizeTrekkingState(s);
  assert.deepEqual(view.players.map(p => p.handCount), [4, 3, 3]);
  assert.deepEqual(view.players.map(p => p.hand), [[], s.players[1].hand, []]);
  assert.ok(unseen.players.every(p => p.hand.length === 0));
  assert.equal(view.deckCount, s.deck.length);
  assert.equal(view.tourDeckCount, s.tourDeck.length);
  assert.deepEqual(view.last, { kind: 'draw', player: 0 });
  const json = JSON.stringify(view);
  for (const card of [...s.players[0].hand, ...s.players[2].hand, ...s.deck, ...s.discard]) {
    assert.ok(!json.includes(`"${card.id}"`));
  }
  for (const field of ['deck', 'discard', 'tourDeck']) assert.ok(!(field in view));
  view.players[1].hand[0].value = 100;
  assert.ok(s.players[1].hand[0].value < 100);
});
