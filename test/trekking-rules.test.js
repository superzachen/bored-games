const { test } = require('node:test');
const assert = require('node:assert/strict');
const { nodes, regions, edges, wraps } = require('../trekking-map.js');
const R = require('../trekking-rules.js');
const { TREK, SOUVENIRS, TOURS, JOURNEYS } = R;
const random = () => .42;
const setup = (count = 2) => R.newTrekking(count, random);
const turn = (s, kind, args = {}) => R.trekkingAction(s, { kind, ...args }, s.turn, random);
const ok = (s, kind, args) => assert.equal(turn(s, kind, args), null);
const cards = (...pips) => pips.map((color, i) => ({ id: `test-${i}`, color, value: 1 }));
const allTrek = s => [...s.deck, ...s.discard, ...s.market, ...s.players.flatMap(p => p.hand)].map(c => c.id).sort();
function active(at = 'teo', count = 2, phase = 'choose') {
  const s = setup(count);
  s.players.forEach((p, i) => { p.at = [at, 'as', 'af', 'oc', 'eu'][i]; });
  s.phase = phase; s.turnNumber = 1;
  return s;
}
function pay(s, id, kind = 'tour', discount = 0) {
  const p = s.players[s.turn];
  p.hand = cards(...TOURS[id].cost.slice(discount));
  ok(s, kind, { cards: p.hand.map(c => c.id) });
}

test('The first-edition atlas includes all 48 named destinations and six airports, with both Pacific links', () => {
  const regionCards = [
    ['Banff', 'Yellowstone', 'Grand Canyon', 'Teotihuacan', 'Chichén Itzá', 'Old Havana', 'National Mall', 'Niagara Falls'],
    ['Galápagos Islands', 'Angel Falls', 'Lençóis Maranhenses', 'Christ the Redeemer', 'Iguazú Falls', 'Torres del Paine', 'Salar de Uyuni', 'Machu Picchu'],
    ['Cliffs of Moher', 'Preikestolen', "Fisherman's Bastion", 'Eiffel Tower', 'Sagrada Familia', 'Colosseum', 'Alhambra', 'Acropolis of Athens'],
    ['Jemaa el-Fna', 'Timbuktu', 'Pyramids of Giza', 'Petra', 'Serengeti', 'Victoria Falls', 'Kruger', 'Table Mountain'],
    ['Kremlin & Red Square', 'Cappadocia', 'Great Wall of China', 'Terracotta Army', 'Mount Fuji', 'Zhangjiajie', 'Taj Mahal', 'Mysore Palace'],
    ['Bagan Temples', 'Ha Long Bay', 'Angkor Wat', 'Borobudur', 'Uluru', 'Great Barrier Reef', 'Sydney Opera House', 'Milford Sound'],
  ];
  assert.equal(regions.length, 6);
  for (let region = 0; region < regions.length; region++) {
    const spots = Object.values(nodes).filter(n => n.region === region);
    assert.deepEqual(spots.filter(n => !n.airport).map(n => n.name).sort(), regionCards[region].slice().sort());
    assert.equal(spots.filter(n => n.airport).length, 1);
    assert.equal(spots.filter(n => n.cubesAt === 3).length, 1);
    assert.equal(spots.filter(n => n.cubesAt === 4).length, 1);
  }
  assert.deepEqual(wraps, [['can', 'fuj'], ['sal', 'syd']]);
  for (const [a, b] of [...wraps, ['nia', 'moh'], ['hav', 'ang'], ['chr', 'tim'], ['kru', 'ulu'], ['fis', 'kre'], ['pet', 'cap'], ['taj', 'bag']]) {
    assert.ok(nodes[a].neighbors.includes(b), `${a} → ${b}`);
  }
  assert.equal(edges.length, new Set(edges.map(ab => ab.slice().sort().join('-'))).size);
  const visited = new Set(['na']);
  for (const id of visited) for (const next of nodes[id].neighbors) {
    assert.ok(nodes[next].neighbors.includes(id)); visited.add(next);
  }
  assert.equal(visited.size, 54);
});

test('Setup stocks 36/42/48 destinations, 75 Trek cards, two Journey families and privately assigned region tokens', () => {
  const expected = [36, 42, 48, 48];
  for (let n = 2; n <= 5; n++) {
    const s = setup(n);
    assert.equal(s.phase, 'setup');
    assert.equal(s.players.length, n);
    assert.ok(s.players.every(p => p.at === null && p.hand.length === 3 && p.suitcase.every(c => c === 0)));
    assert.equal(s.market.length, 4);
    assert.equal(s.tourMarket.length, 4);
    assert.equal(s.tourDeck.length, 44);
    assert.deepEqual([...s.tourMarket, ...s.tourDeck].sort(), Object.keys(TOURS).sort());
    assert.equal(new Set(allTrek(s)).size, 75);
    for (const color of Object.keys(TREK)) for (const value of [1, 2, 3]) {
      assert.equal(allTrek(s).filter(id => id.startsWith(`${color}${value}-`)).length, [7, 5, 3][value - 1]);
    }
    assert.equal(Object.keys(s.souvenirs).length, expected[n - 2]);
    for (const id of Object.keys(nodes)) assert.equal(Object.hasOwn(s.souvenirs, id), nodes[id].cubesAt <= n);
    const amounts = SOUVENIRS.map((_, color) => Object.values(s.souvenirs).filter(c => c === color).length);
    assert.deepEqual(amounts, n === 3 ? [10, 11, 11, 10] : Array(4).fill(n === 2 ? 9 : 12));
    assert.deepEqual(s.journeys.map(id => JOURNEYS[id].face), ['A', 'B']);
    assert.equal(s.regionTokens.length, 6);
    assert.ok(s.regionTokens.every(v => v >= 2 && v <= 6));
    assert.deepEqual(s.tokens, { 3: 18, 5: 12 });
  }
  assert.throws(() => setup(6), /2–5/);
});

test('Airports are chosen in seat order and a free optional flight precedes compulsory movement', () => {
  const s = setup(5);
  for (const id of ['na', 'sa', 'eu', 'as', 'af']) {
    assert.match(turn(s, 'start', { to: 'ban' }), /starting airport/);
    if (id !== 'na') assert.match(turn(s, 'start', { to: 'na' }), /unoccupied/);
    ok(s, 'start', { to: id });
  }
  assert.equal(s.turn, 0);
  assert.equal(s.turnNumber, 1);
  assert.equal(s.phase, 'fly');
  assert.match(turn(s, 'fly', { to: 'af' }), /empty airport/);
  ok(s, 'fly', { to: 'oc' });
  assert.equal(s.players[0].at, 'oc');
  assert.equal(s.phase, 'move');
  assert.equal(s.players[0].hand.length, 3);
  assert.match(turn(s, 'draw', { card: 'blind' }), /must move/);
});

test('First traveler selection rotates airport placement and play back to that seat', () => {
  const s = setup(3);
  ok(s, 'lead', { player: 2, beginner: true });
  assert.equal(s.firstPlayer, 2);
  assert.deepEqual(s.journeys, ['exchange', 'catch']);
  ok(s, 'start', { to: 'eu' });
  ok(s, 'start', { to: 'na' });
  ok(s, 'start', { to: 'af' });
  assert.equal(s.turn, 2);
  assert.equal(s.phase, 'fly');
  assert.deepEqual(s.players.map(p => p.at), ['na', 'af', 'eu']);
});

test('Exact-distance movement blocks occupied transit and endpoints and refuses repeated connections', () => {
  const s = active('na', 2, 'move');
  s.players[1].at = 'mal';
  const p = s.players[0]; p.hand = cards('b', 'r');
  assert.deepEqual([...R.routesFrom(s, 0, 1).keys()], ['teo']);
  assert.ok(!R.routesFrom(s, 0, 2).has('nia'));
  const snapshot = structuredClone(s);
  assert.match(turn(s, 'move', { cards: ['test-0', 'test-1'], to: 'na', path: ['na', 'teo', 'na'] }), /exact distance/);
  assert.match(turn(s, 'move', { cards: ['test-0', 'test-0'], to: 'chi' }), /exact distance/);
  assert.match(turn(s, 'move', { cards: ['test-0'], to: 'can' }), /exact distance/);
  assert.match(turn(s, 'move', { cards: ['test-0', 'test-1'], to: 'hav', path: ['na', 'mal', 'hav'] }), /exact distance/);
  assert.deepEqual(s, snapshot);
  s.souvenirs = { teo: 1, chi: 3 };
  ok(s, 'move', { cards: ['test-0', 'test-1'], to: 'chi' });
  assert.deepEqual(s.lastMove, ['na', 'teo', 'chi']);
  assert.equal(s.players[0].at, 'chi');
  assert.deepEqual(p.suitcase, [0, 0, 0, 1]);
  assert.equal(s.souvenirs.teo, 1);
  assert.equal(s.regionOwners[0], null);
  assert.equal(s.discard.length, 2);
  assert.equal(s.phase, 'choose');
});

test('A destination can be revisited by a fresh connection, but a move must end at a different stop', () => {
  const s = active('na', 2, 'move');
  const p = s.players[0];
  p.hand = [{ id: 'seven-a', color: 'p', value: 3 }, { id: 'seven-b', color: 'r', value: 3 }, { id: 'seven-c', color: 'r', value: 1 }];
  const route = ['na', 'teo', 'can', 'yel', 'ban', 'nia', 'mal', 'na'];
  assert.match(turn(s, 'move', { cards: p.hand.map(c => c.id), to: 'na', path: route }), /exact distance/);
  // A seven-leg loop from Niagara plus the Atlantic link uses eight distinct edges.
  p.at = 'nia'; p.hand[2].value = 2;
  const valid = ['nia', 'ban', 'yel', 'can', 'teo', 'na', 'mal', 'nia', 'moh'];
  assert.ok(R.routesFrom(s, 0, 8).has('moh'));
  ok(s, 'move', { cards: p.hand.map(c => c.id), to: 'moh', path: valid });
  assert.equal(p.at, 'moh');
});

test('Movement is skipped automatically only if no card or legal path exists', () => {
  const s = active('na', 3, 'fly');
  s.players[1].at = 'teo'; s.players[2].at = 'mal';
  assert.equal(R.mustMove(s, 0), false);
  ok(s, 'skip');
  assert.equal(s.phase, 'choose');
  s.phase = 'fly'; s.players[1].at = 'eu'; s.players[0].hand = [];
  ok(s, 'skip');
  assert.equal(s.phase, 'choose');
});

test('Draw Two refills the chosen slot and recycles the discard pile with no hand limit', () => {
  const s = active(), p = s.players[0], originals = allTrek(s);
  p.hand.push(...s.deck.splice(-15));
  s.discard.push(...s.deck.splice(0));
  const first = s.market[1], left = s.market[0], right = s.market[2];
  assert.match(turn(s, 'draw', { card: 'forged' }), /display/);
  ok(s, 'draw', { card: first.id });
  assert.ok(p.hand.includes(first));
  assert.equal(s.turn, 0);
  assert.equal(s.phase, 'draw');
  assert.equal(s.market.length, 4);
  assert.deepEqual([s.market[0], s.market[2]], [left, right]);
  assert.equal(s.discard.length, 0);
  assert.match(turn(s, 'journey'), /second Trek card/);
  ok(s, 'draw', { card: 'blind' });
  assert.equal(p.hand.length, 20);
  assert.equal(s.turn, 1);
  assert.deepEqual(allTrek(s), originals);
});

test('Exact Tour data uses all five icon types and the four published base point values', () => {
  assert.equal(Object.keys(TOURS).length, 48);
  assert.deepEqual([...new Set(Object.values(TOURS).map(t => t.vp))].sort((a, b) => a - b), [10, 12, 16, 18, 20]);
  assert.deepEqual([...new Set(Object.values(TOURS).flatMap(t => t.cost))].sort(), Object.keys(TREK).sort());
  assert.deepEqual(TOURS.ban, { cost: ['b', 'b'], vp: 12 });
  assert.deepEqual(TOURS.moh, { cost: ['b', 'b', 'b'], vp: 20 });
  assert.deepEqual(TOURS.giz, { cost: ['r', 'p', 'y'], vp: 16 });
  assert.deepEqual(TOURS.ree, { cost: ['b', 'b', 'r'], vp: 18 });
  assert.deepEqual(TOURS.syd, { cost: ['r', 'r'], vp: 12 });
});

test('Tours spend chosen pips, slide older cards right and take the exact slot token', () => {
  const s = active('ban');
  s.tourMarket = ['can', 'chi', 'ban', 'teo']; s.tourDeck = ['fuj'];
  s.players[0].hand = cards('b', 'g', 'b');
  assert.match(turn(s, 'tour', { cards: ['test-0', 'test-1'] }), /matching/);
  ok(s, 'tour', { cards: ['test-0', 'test-2'] });
  assert.deepEqual(s.tourMarket, ['fuj', 'can', 'chi', 'teo']);
  assert.equal(s.players[0].tokens, 3);
  assert.deepEqual(s.players[0].tours, ['ban']);
  assert.deepEqual(s.players[0].hand, [cards('b', 'g')[1]]);
  assert.equal(s.tokens[3], 17);
  assert.equal(s.finale, null); // Tour deck exhaustion does not end the first edition.
  const other = active('teo');
  other.tourMarket = ['can', 'chi', 'ban', 'teo']; other.tokens[5] = 1;
  pay(other, 'teo');
  assert.equal(other.players[0].tokens, 5);
  assert.equal(R.tourSlotBonus(other, 2), 0);
  assert.equal(R.tourSlotBonus(other, 3), 3);
});

test('Tours stay in the rightmost slots when the deck runs out', () => {
  const s = active('teo');
  s.tourMarket = ['ban', 'can', 'teo']; s.tourDeck = [];
  assert.deepEqual(s.tourMarket.map((_, i) => R.tourSlotBonus(s, i)), [0, 3, 5]);
  pay(s, 'teo');
  assert.equal(s.players[0].tokens, 5);
  assert.deepEqual(s.tourMarket, ['ban', 'can']);
  s.tokens[5] = 0;
  assert.deepEqual(s.tourMarket.map((_, i) => R.tourSlotBonus(s, i)), [0, 3]);
});

test('An exhausted Journey effect must be explicitly skipped and does not advance on rejection', () => {
  for (const [id, step, error] of [['exchange', 1, /No matching VP tokens/], ['stay', 0, /No blind cards/]]) {
    const s = active('teo', 2, 'journey'); s.journey = { id, step };
    s.tokens[3] = 0; s.deck = []; s.discard = [];
    assert.match(turn(s, 'effect'), error);
    assert.equal(s.journey.step, step);
    assert.equal(s.revision, 0);
    ok(s, 'skip');
    assert.equal(s.revision, 1);
  }
});

test('The fifth Tour and fifth emptied region end only after the triggering seat completes its turn', () => {
  const tour = active('fuj', 4);
  tour.tourMarket = ['ban', 'can', 'mac', 'fuj'];
  tour.players[0].tours = ['chi', 'mys', 'gal', 'ang'];
  pay(tour, 'fuj');
  assert.deepEqual(tour.finale, { reason: 'tours', player: 0 });
  assert.equal(tour.over, true);
  assert.equal(tour.turn, 0); // seats two through four do not get another turn
  const region = active('na', 4, 'move');
  region.souvenirs = { teo: 0, kre: 1 }; region.regionOwners = [null, 1, 1, 1, null, 3];
  region.players[0].hand = cards('p');
  ok(region, 'move', { cards: ['test-0'], to: 'teo' });
  assert.deepEqual(region.finale, { reason: 'regions', player: 0 });
  assert.equal(region.over, false);
  assert.equal(region.regionOwners[0], 0);
  assert.deepEqual(region.players[0].regions, [0]);
  ok(region, 'draw', { card: 'blind' }); assert.equal(region.over, false);
  ok(region, 'draw', { card: 'blind' }); assert.equal(region.over, true);
  assert.equal(region.scores[0].regions, region.regionTokens[0]);
});

test('Journeys are distributed in A/B pairs, cost two matching cards and are reusable', () => {
  assert.equal(Object.values(JOURNEYS).filter(j => j.face === 'A').length, 6);
  assert.equal(Object.values(JOURNEYS).filter(j => j.face === 'B').length, 6);
  const s = active('teo'); s.journeys = ['stay', 'catch'];
  s.players[0].hand = cards('r', 'g', 'r');
  assert.match(turn(s, 'journey', { journey: 'stay', cards: ['test-0', 'test-1'] }), /matching/);
  assert.match(turn(s, 'journey', { journey: 'sky', cards: ['test-0', 'test-2'] }), /face-up/);
  ok(s, 'journey', { journey: 'stay', cards: ['test-0', 'test-2'] });
  assert.deepEqual(s.journey, { id: 'stay', step: 0 });
  assert.match(turn(s, 'draw', { card: 'blind' }), /Finish resolving/);
  ok(s, 'effect'); assert.equal(s.players[0].hand.length, 3);
  ok(s, 'effect'); assert.equal(s.players[0].tokens, 5);
  assert.deepEqual(s.journeys, ['stay', 'catch']);
  assert.equal(s.turn, 1);
});

test('All 12 first-edition Journey cards resolve their effects in order', () => {
  const journeys = Object.keys(JOURNEYS);
  for (const id of journeys) {
    const s = active('teo'), p = s.players[0];
    // Fixtures match destinations with both a three-pip and a two-pip card, a spare same-icon pair and an empty site.
    s.journeys = [id]; s.tourMarket = ['nia', 'ban', 'teo', 'can'];
    delete s.souvenirs.can;
    s.souvenirs.chi = 1;
    p.suitcase[0] = 2; s.majorities[0] = 0;
    p.hand = cards('b', 'b');
    ok(s, 'journey', { journey: id, cards: ['test-0', 'test-1'] });
    for (const effect of JOURNEYS[id].steps) {
      assert.deepEqual(R.currentStep(s), effect);
      if (effect.tour) {
        const slot = s.tourMarket.indexOf(p.at);
        assert.notEqual(slot, -1);
        const at = p.at;
        pay(s, at, 'effect', effect.tour);
        assert.ok(p.tours.includes(at));
      } else if (effect.walk) {
        ok(s, 'effect', { to: 'chi', path: ['teo', 'chi'] }); assert.equal(p.at, 'chi'); assert.equal(p.suitcase[1], 1);
      } else if (effect.jump) {
        const to = { regional: 'na', airport: 'eu', any: 'chi', empty: 'can' }[effect.jump];
        ok(s, 'effect', { to }); assert.equal(p.at, to);
      } else if (effect.swap) {
        ok(s, 'effect', { player: 1 }); assert.equal(p.at, 'as'); assert.equal(s.players[1].at, 'teo');
      } else if (effect.recolor) {
        ok(s, 'effect', { from: 0, to: 3 }); assert.deepEqual(p.suitcase, [1, 0, 0, 1]); assert.equal(s.majorities[0], null);
      } else if (effect.collect) {
        assert.match(turn(s, 'effect', { to: 'tab' }), /current region/);
        ok(s, 'effect', { to: 'chi' }); assert.equal(p.at, 'na'); assert.equal(p.suitcase[1], 1);
      } else if (effect.token) {
        const before = p.tokens; ok(s, 'effect'); assert.equal(p.tokens - before, effect.token);
      } else if (effect.blind) {
        const before = p.hand.length; ok(s, 'effect'); assert.equal(p.hand.length - before, effect.blind);
      }
    }
    assert.equal(s.turn, 1, id);
    assert.equal(s.journey, null, id);
  }
});

test('Optional Journey steps can be skipped even when final scoring is pending', () => {
  const s = active('teo'); s.journeys = ['sky']; s.tourMarket[0] = 'teo'; s.players[0].tours = ['ban', 'fuj', 'can', 'moh'];
  s.players[0].hand = cards('g', 'g');
  ok(s, 'journey', { journey: 'sky', cards: ['test-0', 'test-1'] });
  pay(s, 'teo', 'effect', 1);
  assert.equal(s.finale.reason, 'tours'); assert.equal(s.over, false);
  ok(s, 'skip'); assert.equal(s.over, true);
});

test('Most Souvenirs tiles require two cubes; a tie retains the holder and only a strict lead steals it', () => {
  const s = active('na', 3, 'move');
  s.souvenirs.teo = 2;
  const p = s.players[0], q = s.players[1];
  p.suitcase[2] = 1; p.hand = cards('r');
  ok(s, 'move', { to: 'teo', cards: ['test-0'] });
  assert.equal(s.majorities[2], 0);
  q.at = 'na'; q.suitcase[2] = 1; q.hand = cards('b');
  s.turn = 1; s.phase = 'move'; s.souvenirs.mal = 2;
  ok(s, 'move', { to: 'mal', cards: ['test-0'] });
  assert.equal(s.majorities[2], 0);
  s.phase = 'move'; s.souvenirs.nia = 2; q.hand = cards('b');
  ok(s, 'move', { to: 'nia', cards: ['test-0'] });
  assert.equal(s.majorities[2], 1);
  assert.deepEqual(R.scoreGame(s).scores.map(x => x.majorities[2]), [0, 10, 0]);
});

test('Suitcase score and tile points have a two-player side and ties only use total souvenirs', () => {
  const two = active(), three = active('teo', 3);
  two.players[0].suitcase = [3, 5, 3, 3]; three.players[0].suitcase = [3, 5, 3, 3];
  assert.equal(R.setsVP(two, two.players[0]), 10);
  assert.equal(R.setsVP(three, three.players[0]), 17);
  assert.deepEqual(SOUVENIRS.map((_, c) => R.majorityVP(two, c)), [7, 6, 5, 4]);
  assert.deepEqual(SOUVENIRS.map((_, c) => R.majorityVP(three, c)), [12, 11, 10, 9]);
  two.players[0].suitcase = [0, 1, 0, 0]; two.players[1].suitcase = [1, 1, 0, 0];
  two.players[0].tours = ['ban']; two.players[1].tokens = 12;
  assert.deepEqual(R.scoreGame(two).scores.map(s => s.total), [12, 12]);
  assert.deepEqual(R.scoreGame(two).winners, [1]);
  two.players[0].suitcase[3] = 1;
  assert.deepEqual(R.scoreGame(two).winners, [0, 1]);
});

test('Snapshots redact opponents’ hands, draw piles and face-down stamps through the finish', () => {
  const s = active(), hiddenHands = [...s.players[0].hand, ...s.deck];
  s.regionOwners[0] = 0; s.players[0].regions.push(0);
  const view = R.sanitizeTrekkingState(s, 1), owner = R.sanitizeTrekkingState(s, 0);
  assert.deepEqual(view.players[0].hand, []);
  assert.equal(view.players[0].handCount, 3);
  assert.deepEqual(view.players[1].hand, s.players[1].hand);
  assert.deepEqual(view.regionTokens, Array(6).fill(null));
  assert.equal(owner.regionTokens[0], s.regionTokens[0]);
  assert.ok(hiddenHands.every(c => !JSON.stringify(view).includes(`"${c.id}"`)));
  for (const key of ['deck', 'tourDeck', 'discard']) assert.equal(view[key], undefined);
  assert.equal(view.deckCount, s.deck.length);
  assert.match(R.trekkingAction(s, { kind: 'draw', card: 'blind' }, 1), /not your turn/);
  assert.match(turn(s, 'draw', { card: 'blind', revision: 42 }), /has changed/);
  s.over = true;
  assert.deepEqual(R.sanitizeTrekkingState(s, 1).regionTokens, s.regionTokens);
  assert.deepEqual(R.sanitizeTrekkingState(s, 1).players[0].hand, []);
});
