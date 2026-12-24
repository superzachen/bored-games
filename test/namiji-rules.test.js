const { test } = require('node:test');
const assert = require('node:assert/strict');
const R = require('../namiji-rules.js');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('Namiji 2-5p setup initializes 41-stop coastal route, bags, decks, and starting order', () => {
  assert.equal(R.ROUTE.length, 41);
  assert.equal(R.ROUTE[0].kind, 'start');
  assert.equal(R.ROUTE[40].kind, 'finish');
  assert.deepEqual(R.ROUTE.filter((s) => s.kind === 'dock').map((s) => s.index), [8, 16, 24, 32]);
  assert.equal(R.ROUTE.filter((s) => !['start', 'dock', 'finish'].includes(s.kind)).length, 35);
  assert.ok(R.ROUTE.filter((s) => s.kind === 'dolphin').length >= 3);
  assert.ok(R.ROUTE.filter((s) => s.kind === 'octopus').length >= 4);
  assert.ok(R.ROUTE.filter((s) => s.kind === 'whale').length >= 5);

  for (const count of [2, 3, 4, 5]) {
    const s = R.newNamiji(count, { rng: mulberry32(count * 17) });
    assert.equal(s.players.length, count);
    assert.equal(s.doubleStopsEnabled, count >= 4);
    assert.equal(s.turn, 0);
    assert.equal(s.phase, 'sail');
    assert.equal(s.fishBag.length, 64);
    assert.equal(s.crustaceanBag.length, 30);
    assert.equal(s.crustaceanBag.filter((t) => t.kind === 'crab').length, 6);
    assert.equal(s.crustaceanBag.filter((t) => t.kind === 'shrimp').length, 24);
    assert.equal(s.sacredRockDeck.length, 16);
    assert.equal(s.upgradeDeck.length, 28);
    // Player 1 sits furthest back in Starting Harbor so Player 1 moves first
    assert.equal(s.players[0].slot, count - 1);
    assert.equal(s.players[count - 1].slot, 0);
  }
});

test('Furthest-back boat moves next and cannot sail past the next mandatory Dock', () => {
  const rng = mulberry32(101);
  const s = R.newNamiji(2, { rng });

  // From stop 0, legal moves are 1..8 (Dock I at 8), never 9+
  const initialMoves = R.legalMoves(s, 0);
  assert.deepEqual(initialMoves, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.match(R.namijiAction(s, { kind: 'sail', to: 9 }, 0, rng), /not reachable/i);

  // Boat 1 sails far ahead to stop 7 (Octopus Panorama — resolves immediately)
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 7 }, 0, rng), null);
  assert.equal(s.players[0].stop, 7);
  assert.equal(s.turn, 1);

  // Boat 2 sails to stop 2 (Dolphin), stays furthest back, so Boat 2 moves AGAIN!
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 2 }, 1, rng), null);
  assert.equal(s.players[1].stop, 2);
  assert.equal(s.turn, 1);

  // Boat 2 sails to stop 3 (Whale), still behind stop 7, moves AGAIN!
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 3 }, 1, rng), null);
  assert.equal(s.turn, 1);

  // Boat 2 jumps past Boat 1 straight to Dock I (stop 8) -> drafts upgrade -> Boat 1 (at 7) is now furthest back!
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 8 }, 1, rng), null);
  assert.equal(s.phase, 'dock');
  assert.equal(s.docks[0].revealed.length, 3); // 2 players + 1 = 3
  const pick = s.docks[0].revealed.find((u) => !['rearrange', 'harbor_catch'].includes(u.type)) || s.docks[0].revealed[0];
  assert.equal(R.namijiAction(s, { kind: 'pickUpgrade', upgradeId: pick.id }, 1, rng), null);
  if (s.phase === 'place_fish') {
    assert.equal(R.namijiAction(s, { kind: 'placeFish', fishIndex: 0, row: 0, col: 0 }, 1, rng), null);
  }
  assert.equal(s.turn, 0);
  assert.deepEqual(R.legalMoves(s, 0), [8]);
});

test('Double stops open in 4-5p games with second-arrival tie-break moving first, and stay single in 2-3p', () => {
  const rng = mulberry32(202);
  // 3p: stop 2 (dolphin, double: true) only allows 1 boat
  const s3 = R.newNamiji(3, { rng });
  assert.equal(R.namijiAction(s3, { kind: 'sail', to: 2 }, 0, rng), null);
  assert.equal(R.legalMoves(s3, 1).includes(2), false);

  // 4p: stop 2 allows 2 boats, stop 4 (trap, double: false) allows only 1 boat
  const s4 = R.newNamiji(4, { rng });
  assert.equal(R.namijiAction(s4, { kind: 'sail', to: 2 }, 0, rng), null); // seat 0 at stop 2, slot 0
  assert.equal(s4.players[0].slot, 0);
  assert.equal(R.legalMoves(s4, 1).includes(2), true);
  assert.equal(R.namijiAction(s4, { kind: 'sail', to: 2 }, 1, rng), null); // seat 1 at stop 2, slot 1
  assert.equal(s4.players[1].slot, 1);
  // 3rd boat cannot enter stop 2
  assert.equal(R.legalMoves(s4, 2).includes(2), false);
  // Send seats 2 and 3 ahead to stops 3 and 7 so stop 2 is furthest back
  assert.equal(R.namijiAction(s4, { kind: 'sail', to: 3 }, 2, rng), null);
  assert.equal(R.namijiAction(s4, { kind: 'sail', to: 7 }, 3, rng), null);

  // Between seat 0 (slot 0) and seat 1 (slot 1) at stop 2, seat 1 (2nd arrival / outer slot) moves FIRST!
  assert.equal(s4.turn, 1);
  assert.equal(R.namijiAction(s4, { kind: 'sail', to: 3 }, 1, rng), null);
  assert.equal(s4.turn, 0);
});

test('Dock arrival order drafts upgrades first while last arrival departs first into the next leg', () => {
  const rng = mulberry32(303);
  const s = R.newNamiji(3, { rng });
  // Ensure deterministic non-interactive upgrades at Dock I
  s.upgradeDeck = [
    { id: 'u1', type: 'spyglass', name: 'Spyglass', timing: 'Ongoing', summary: '' },
    { id: 'u2', type: 'bamboo_rod', name: 'Bamboo Rod', timing: 'Ongoing', summary: '' },
    { id: 'u3', type: 'iron_pot', name: 'Iron Pot', timing: 'Ongoing', summary: '' },
    { id: 'u4', type: 'sea_chest', name: 'Sea Chest', timing: 'End-Game', summary: '' },
  ];

  // Seat 0 -> stop 2, Seat 1 -> Dock I (arrives 1st!), Seat 2 -> stop 3
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 2 }, 0, rng), null);
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 8 }, 1, rng), null);
  assert.equal(s.docks[0].revealed.length, 4); // 3p + 1
  assert.equal(R.namijiAction(s, { kind: 'pickUpgrade', upgradeId: 'u4' }, 1, rng), null);
  assert.equal(s.players[1].slot, 0); // 1st arrival

  assert.equal(R.namijiAction(s, { kind: 'sail', to: 3 }, 2, rng), null);
  // Seat 0 at stop 2 sails to Dock I (arrives 2nd)
  assert.equal(s.turn, 0);
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 8 }, 0, rng), null);
  assert.equal(R.namijiAction(s, { kind: 'pickUpgrade', upgradeId: 'u3' }, 0, rng), null);
  assert.equal(s.players[0].slot, 1);

  // Seat 2 at stop 3 sails to Dock I (arrives 3rd / last)
  assert.equal(s.turn, 2);
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 8 }, 2, rng), null);
  assert.equal(s.docks[0].revealed.length, 2); // still 2 choices left for last player
  assert.equal(R.namijiAction(s, { kind: 'pickUpgrade', upgradeId: 'u2' }, 2, rng), null);
  assert.equal(s.players[2].slot, 2);

  // Dock I is now complete (unpicked u1 discarded), and Seat 2 (last to arrive) departs FIRST!
  assert.equal(s.docks[0].completed, true);
  assert.equal(s.docks[0].revealed.length, 0);
  assert.equal(s.turn, 2);
  assert.ok(R.legalMoves(s, 2).includes(9));
  assert.ok(R.legalMoves(s, 2).includes(16));
});

test('Line Fishing, Net Fishing, 3x4 Fish Rack row/col scoring, previews, and Rearrange Deck swaps', () => {
  const rng = mulberry32(404);
  const s = R.newNamiji(2, { rng });
  const p0 = s.players[0];

  // Pre-fill Row 0 cols 0..2 with red bream/mackerel/puffer (all red)
  p0.rack[0][0] = { id: 'x1', species: 'bream', color: 'red' };
  p0.rack[0][1] = { id: 'x2', species: 'mackerel', color: 'red' };
  p0.rack[0][2] = { id: 'x3', species: 'puffer', color: 'red' };
  // Pre-fill Col 3 rows 1..2 with flatfish (blue, green)
  p0.rack[1][3] = { id: 'x4', species: 'flatfish', color: 'blue' };
  p0.rack[2][3] = { id: 'x5', species: 'flatfish', color: 'green' };

  // Put a red flatfish on top of fishBag so placing it at (0,3) completes BOTH Row 0 (color +5) AND Col 3 (species +3) = +8 VP!
  const targetFish = { id: 'f-win', species: 'flatfish', color: 'red' };
  const dummyFish = { id: 'f-other', species: 'bream', color: 'yellow' };
  s.fishBag.push(dummyFish, targetFish);

  // Verify previewRackPlacement matches exact +8 VP
  const prev = R.previewRackPlacement(
    p0.rack, targetFish, 0, 3,
    p0.scoredRowColor, p0.scoredRowSpecies, p0.scoredColColor, p0.scoredColSpecies,
  );
  assert.equal(prev.valid, true);
  assert.equal(prev.points, 8);
  assert.equal(prev.rowColor, true);
  assert.equal(prev.colSpecies, true);

  // Sail Seat 0 to Line Fishing (stop 1) -> draws 2, keeps targetFish, returns dummyFish
  const bagBefore = s.fishBag.length;
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 1 }, 0, rng), null);
  assert.equal(s.phase, 'place_fish');
  assert.equal(s.pending.drawn.length, 2);
  assert.equal(s.pending.remainingPlacements, 1);

  const idx = s.pending.drawn.findIndex((f) => f.id === 'f-win');
  assert.equal(R.namijiAction(s, { kind: 'placeFish', fishIndex: idx, row: 0, col: 3 }, 0, rng), null);
  assert.equal(p0.fishScore, 8);
  assert.equal(p0.scoredRowColor[0], true);
  assert.equal(p0.scoredColSpecies[3], true);
  assert.equal(s.fishBag.length, bagBefore - 1); // 1 kept, 1 returned!

  // Test identical-fish column completion (+6 VP for both color & species) via Net Fishing (stop 5) for Seat 1
  const p1 = s.players[1];
  p1.rack[0][0] = { id: 'y1', species: 'bream', color: 'blue' };
  s.fishBag.push(
    { id: 'y2', species: 'bream', color: 'blue' },
    { id: 'y3', species: 'bream', color: 'blue' },
  );
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 5 }, 1, rng), null);
  assert.equal(s.phase, 'place_fish');
  assert.equal(s.pending.remainingPlacements, 2);
  assert.equal(R.namijiAction(s, { kind: 'placeFish', fishIndex: 0, row: 1, col: 0 }, 1, rng), null);
  assert.equal(s.phase, 'place_fish');
  assert.equal(R.namijiAction(s, { kind: 'placeFish', fishIndex: 0, row: 2, col: 0 }, 1, rng), null);
  assert.equal(p1.fishScore, 6); // 3 (color) + 3 (species)
  assert.equal(s.phase, 'sail');

  // Test Rearrange Deck swap scoring without double-scoring already scored col 0
  p1.rack[1][1] = { id: 'y4', species: 'mackerel', color: 'yellow' };
  p1.rack[2][1] = { id: 'y5', species: 'mackerel', color: 'red' };
  p1.rack[0][2] = { id: 'y6', species: 'mackerel', color: 'green' };
  s.turn = 1;
  s.phase = 'swap_rack';
  s.pending = { source: 'rearrange' };
  // Swapping (0,2) into (0,1) completes Col 1 species (+3 VP)
  assert.equal(R.namijiAction(s, { kind: 'swapRack', from: { row: 0, col: 2 }, to: { row: 0, col: 1 } }, 1, rng), null);
  assert.equal(p1.fishScore, 9);
  assert.equal(p1.scoredColSpecies[1], true);
});

test('Marine Panoramas score escalating VP, award first-to-complete +3 bonus once, and block completed tracks', () => {
  const rng = mulberry32(505);
  const s = R.newNamiji(2, { rng });
  s.players[0].upgrades.push({ id: 'u-spy', type: 'spyglass', name: 'Spyglass', timing: 'Ongoing', summary: '' });

  // Seat 0 collects all 3 Dolphin cards across stops 2, 12, 22
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 2 }, 0, rng), null); // 1 + 1 spyglass = 2
  assert.equal(s.players[0].panoramaScore, 2);

  // Move Seat 0 to stop 11 then 12
  s.players[0].stop = 11;
  s.players[1].stop = 12; // temporarily move p1 ahead so p0 is turn
  s.players[1].stop = 13;
  s.turn = 0;
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 12 }, 0, rng), null); // 2 + 1 = 3 -> total 5
  assert.equal(s.players[0].panoramaScore, 5);

  s.players[0].stop = 21;
  s.players[1].stop = 23;
  s.turn = 0;
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 22 }, 0, rng), null); // 3 + 1 = 4 -> total 9, plus +3 bonus!
  assert.equal(s.players[0].panoramaScore, 9);
  assert.equal(s.players[0].panoramaBonusScore, 3);
  assert.equal(s.panoramaBonuses.dolphin, 0);

  // Now Seat 0 cannot stop on Dolphin stop 33 because Dolphin is already complete!
  s.players[0].stop = 32;
  s.players[1].stop = 34;
  s.turn = 0;
  assert.equal(R.legalMoves(s, 0).includes(33), false);

  // Seat 1 completes Dolphin at stop 33 -> gets card VP (3), NO first-to-complete bonus
  s.players[1].panoramas.dolphin = 2;
  s.players[1].stop = 32;
  s.players[0].stop = 35;
  s.turn = 1;
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 33 }, 1, rng), null);
  assert.equal(s.players[1].panoramaScore, 3);
  assert.equal(s.players[1].panoramaBonusScore, 0);
  assert.equal(s.panoramaBonuses.dolphin, 0);
});

test('Crustacean Trap supports push-your-luck banking, 2nd-crab busting, and Iron Pot 3rd-crab protection', () => {
  const rng = mulberry32(606);
  const s = R.newNamiji(2, { rng });

  // Stack deterministic tokens at top of crustaceanBag (popped from end)
  s.crustaceanBag = [
    { id: 'c1', kind: 'crab', value: 0 },
    { id: 'c2', kind: 'crab', value: 0 },
    { id: 's1', kind: 'shrimp', value: 3 },
    { id: 'c3', kind: 'crab', value: 0 },
    { id: 's2', kind: 'shrimp', value: 2 },
  ];

  assert.equal(R.namijiAction(s, { kind: 'sail', to: 4 }, 0, rng), null);
  assert.equal(s.phase, 'trap');
  // Must draw at least once before stopping
  assert.match(R.namijiAction(s, { kind: 'trapStop' }, 0, rng), /at least one/i);

  // Draw Shrimp (+2), Crab (1/2), Shrimp (+3) -> stop and bank +5 VP; 1 Crab returns to bag!
  assert.equal(R.namijiAction(s, { kind: 'trapDraw' }, 0, rng), null);
  assert.equal(R.namijiAction(s, { kind: 'trapDraw' }, 0, rng), null);
  assert.equal(R.namijiAction(s, { kind: 'trapDraw' }, 0, rng), null);
  assert.equal(s.pending.shrimpValue, 5);
  assert.equal(s.pending.crabs, 1);
  assert.equal(R.namijiAction(s, { kind: 'trapStop' }, 0, rng), null);
  assert.equal(s.players[0].crustaceanScore, 5);
  assert.equal(s.players[0].shrimpCount, 2);
  assert.equal(s.crustaceanBag.length, 3); // 2 untouched crabs + 1 returned crab

  // Seat 1 pushes luck and busts on 2nd crab -> all drawn tokens returned to bag, 0 VP gained
  s.crustaceanBag = [
    { id: 'b1', kind: 'crab', value: 0 },
    { id: 'b2', kind: 'shrimp', value: 3 },
    { id: 'b3', kind: 'crab', value: 0 },
  ];
  assert.match(R.namijiAction(s, { kind: 'sail', to: 11 }, 1, rng), /not reachable/i);
  s.players[1].stop = 8;
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 11 }, 1, rng), null);
  assert.equal(R.namijiAction(s, { kind: 'trapDraw' }, 1, rng), null); // crab 1
  assert.equal(R.namijiAction(s, { kind: 'trapDraw' }, 1, rng), null); // shrimp 3
  assert.equal(R.namijiAction(s, { kind: 'trapDraw' }, 1, rng), null); // crab 2 -> BUST!
  assert.equal(s.players[1].crustaceanScore, 0);
  assert.equal(s.last.kind, 'trap_bust');
  assert.equal(s.crustaceanBag.length, 3); // all returned!

  // Iron Pot lets Seat 0 survive 2 crabs and bank!
  s.players[0].upgrades.push({ id: 'u-pot', type: 'iron_pot', name: 'Iron Pot', timing: 'Ongoing', summary: '' });
  s.players[0].stop = 8;
  s.players[1].stop = 12;
  s.turn = 0;
  s.crustaceanBag = [
    { id: 'p1', kind: 'crab', value: 0 },
    { id: 'p2', kind: 'shrimp', value: 3 },
    { id: 'p3', kind: 'crab', value: 0 },
    { id: 'p4', kind: 'crab', value: 0 },
  ];
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 11 }, 0, rng), null);
  assert.equal(s.pending.crabLimit, 3);
  assert.equal(R.namijiAction(s, { kind: 'trapDraw' }, 0, rng), null); // crab 1
  assert.equal(R.namijiAction(s, { kind: 'trapDraw' }, 0, rng), null); // crab 2 (safe!)
  assert.equal(s.phase, 'trap');
  assert.equal(R.namijiAction(s, { kind: 'trapDraw' }, 0, rng), null); // shrimp 3
  assert.equal(R.namijiAction(s, { kind: 'trapStop' }, 0, rng), null);
  assert.equal(s.players[0].crustaceanScore, 8);
});

test('Sacred Rocks keep secret objectives redacted per seat until voyage end and score all 16 card kinds', () => {
  const rng = mulberry32(707);
  const s = R.newNamiji(3, { rng });

  // Seat 0 sails to Sacred Rock (stop 6)
  assert.equal(R.namijiAction(s, { kind: 'sail', to: 6 }, 0, rng), null);
  assert.equal(s.phase, 'sacred_rock');
  assert.equal(s.pending.offered.length, 2);

  // Sanitizer shows offered cards ONLY to seat 0, hides them from seats 1 & 2, and hides all decks/bags
  const view0 = R.sanitizeNamijiState(s, 0);
  const view1 = R.sanitizeNamijiState(s, 1);
  assert.equal(view0.pending.offered.length, 2);
  assert.equal(view1.pending.offered, null);
  assert.equal(view1.pending.offeredCount, 2);
  for (const secretField of ['fishBag', 'crustaceanBag', 'sacredRockDeck', 'upgradeDeck']) {
    assert.equal(view0[secretField], undefined);
    assert.equal(view1[secretField], undefined);
  }

  const chosen = s.pending.offered[0];
  assert.equal(R.namijiAction(s, { kind: 'pickSacred', cardId: chosen.id }, 0, rng), null);
  assert.equal(s.players[0].sacredRocks.length, 1);

  // After pick, Seat 0 sees their Sacred Rock; Seat 1 sees only sacredRockCount === 1
  const after0 = R.sanitizeNamijiState(s, 0);
  const after1 = R.sanitizeNamijiState(s, 1);
  assert.equal(after0.players[0].sacredRocks.length, 1);
  assert.equal(after0.players[0].sacredRocks[0].id, chosen.id);
  assert.equal(after1.players[0].sacredRocks.length, 0);
  assert.equal(after1.players[0].sacredRockCount, 1);
  assert.ok(!JSON.stringify(after1).includes(chosen.name));

  // Verify every single one of the 16 Sacred Rock cards computes cleanly on a populated player
  const sample = s.players[0];
  sample.rack[0] = [
    { id: 'a1', species: 'bream', color: 'red' },
    { id: 'a2', species: 'bream', color: 'red' },
    { id: 'a3', species: 'bream', color: 'red' },
    { id: 'a4', species: 'mackerel', color: 'blue' },
  ];
  sample.rack[1] = [
    { id: 'a5', species: 'puffer', color: 'green' },
    { id: 'a6', species: 'flatfish', color: 'yellow' },
    { id: 'a7', species: 'mackerel', color: 'blue' },
    { id: 'a8', species: 'puffer', color: 'green' },
  ];
  sample.rack[2][0] = { id: 'a9', species: 'flatfish', color: 'yellow' };
  sample.scoredRowColor[0] = true;
  sample.panoramas = { dolphin: 3, octopus: 4, whale: 5 };
  sample.shrimpCount = 4;
  sample.upgrades = [
    { id: 'u1', type: 'spyglass' },
    { id: 'u2', type: 'tide_chart' },
  ];
  for (const card of R.SACRED_ROCKS) {
    const pts = R.scoreSacredRock(card, sample);
    assert.ok(Number.isInteger(pts) && pts > 0, `Expected positive score for ${card.id}, got ${pts}`);
  }
});

test('Full simulated Namiji games for 2, 3, 4, and 5 players run cleanly to completion', () => {
  for (const count of [2, 3, 4, 5]) {
    const rng = mulberry32(900 + count * 31);
    const s = R.newNamiji(count, { rng });
    let steps = 0;

    while (!s.over && steps < 2500) {
      steps += 1;
      const actor = s.turn;
      let err = null;

      if (s.phase === 'sail') {
        const moves = R.legalMoves(s, actor);
        assert.ok(moves.length > 0, `No legal moves for seat ${actor} in ${count}p game`);
        const pick = moves[Math.floor(rng() * Math.min(moves.length, 3))];
        err = R.namijiAction(s, { kind: 'sail', to: pick }, actor, rng);
      } else if (s.phase === 'place_fish') {
        const p = s.players[actor];
        let best = null;
        for (let fi = 0; fi < s.pending.drawn.length; fi++) {
          for (let r = 0; r < R.RACK_ROWS; r++) {
            for (let c = 0; c < R.RACK_COLS; c++) {
              if (p.rack[r][c]) continue;
              const prev = R.previewRackPlacement(
                p.rack, s.pending.drawn[fi], r, c,
                p.scoredRowColor, p.scoredRowSpecies, p.scoredColColor, p.scoredColSpecies,
              );
              if (!best || prev.points > best.points) best = { fi, r, c, points: prev.points };
            }
          }
        }
        assert.ok(best, 'Expected an empty rack slot');
        err = R.namijiAction(s, { kind: 'placeFish', fishIndex: best.fi, row: best.r, col: best.c }, actor, rng);
      } else if (s.phase === 'trap') {
        const shouldDraw = s.pending.drawn.length === 0 || (s.pending.crabs < s.pending.crabLimit - 1 && s.pending.drawn.length < 3 && s.crustaceanBag.length > 0);
        err = R.namijiAction(s, { kind: shouldDraw ? 'trapDraw' : 'trapStop' }, actor, rng);
      } else if (s.phase === 'sacred_rock') {
        err = R.namijiAction(s, { kind: 'pickSacred', cardId: s.pending.offered[0].id }, actor, rng);
      } else if (s.phase === 'dock') {
        const dock = s.docks[s.pending.dockIndex];
        err = R.namijiAction(s, { kind: 'pickUpgrade', upgradeId: dock.revealed[0].id }, actor, rng);
      } else if (s.phase === 'swap_rack') {
        err = R.namijiAction(s, { kind: 'skipSwap' }, actor, rng);
      }

      assert.equal(err, null, `Unexpected error at step ${steps} (${count}p): ${err}`);
    }

    assert.equal(s.over, true, `${count}p game did not finish in ${steps} steps`);
    assert.ok(s.players.every((p) => p.stop === R.FINISH_INDEX));
    assert.equal(s.scores.length, count);
    assert.ok(s.winners.length >= 1);
    for (const sc of s.scores) {
      assert.equal(
        sc.total,
        sc.fishRack + sc.panoramas + sc.panoramaBonuses + sc.crustaceans + sc.sacredRocks + sc.dockBonuses,
      );
    }

    // At game over, sanitized state reveals all Sacred Rocks to every viewer
    const finalView = R.sanitizeNamijiState(s, 0);
    for (let i = 0; i < count; i++) {
      assert.equal(finalView.players[i].sacredRocks.length, s.players[i].sacredRocks.length);
    }
  }
});
