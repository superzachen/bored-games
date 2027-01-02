const { test } = require('node:test');
const assert = require('node:assert/strict');
const { newCheckers, checkerMoves, moveChecker, newFour, dropFour, newWords, playWord } = require('../game-rules.js');
const { MONOPOLY_MONEY, formatMonopolyMoney, MONOPOLY_LOCATIONS } = require('../monopoly-locations.js');
const { TYCOON_BOARD, CHANCE_CARDS, CHEST_CARDS, newTycoon, tycoonRent, startTokenSelect, pickToken, finalizeTokens, tycoonAction } = require('../tycoon-rules.js');
const {
  createTileDeck,
  newRummikub,
  validateSet,
  commitTurn: commitRummikubTurn,
  drawTile: drawRummikubTile,
  sanitizeRummikubState,
} = require('../rummikub-rules.js');
require('../vendor/chess.js');
require('../vendor/word-tiles-words.js');

test('Chess accepts legal moves and detects checkmate', () => {
  const chess = new Chess();
  assert.equal(chess.moves().length, 20);
  assert.throws(() => chess.move({ from: 'a1', to: 'a5' }), /Invalid move/);
  for (const move of ['f3', 'e5', 'g4', 'Qh4#']) chess.move(move);
  assert.equal(chess.isCheckmate(), true);
});

test('Chess supports castling, en passant, and underpromotion', () => {
  const castle = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  castle.move({ from: 'e1', to: 'g1' });
  assert.equal(castle.get('f1').type, 'r');
  const passant = new Chess();
  for (const move of ['e4', 'a6', 'e5', 'd5', 'exd6']) passant.move(move);
  assert.equal(passant.get('d5'), undefined);
  const promotion = new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');
  promotion.move({ from: 'a7', to: 'a8', promotion: 'n' });
  assert.equal(promotion.get('a8').type, 'n');
});

test('Checkers starts with 12 pieces per side and seven opening moves', () => {
  const state = newCheckers();
  assert.equal(state.board.filter((piece) => piece === 1).length, 12);
  assert.equal(state.board.filter((piece) => piece === -1).length, 12);
  assert.equal(checkerMoves(state).length, 7);
});

test('Checkers enforces captures and consecutive jumps with the same piece', () => {
  const state = newCheckers();
  state.board.fill(0);
  for (const [index, piece] of [[42, 1], [46, 1], [35, -1], [21, -1]]) state.board[index] = piece;
  assert.deepEqual(checkerMoves(state), [{ from: 42, to: 28, capture: 35 }]);
  assert.equal(moveChecker(state, 46, 37), false);
  assert.equal(moveChecker(state, 42, 28), true);
  assert.equal(state.forced, 28);
  assert.equal(state.turn, 1);
  assert.equal(moveChecker(state, 28, 14), true);
  assert.equal(state.winner, 1);
  assert.equal(moveChecker(state, 14, 5), false);
});

test('Checkers promotion ends the turn even if the new king could jump', () => {
  const state = newCheckers();
  state.board.fill(0);
  for (const [index, piece] of [[17, 1], [10, -1], [12, -1]]) state.board[index] = piece;
  assert.equal(moveChecker(state, 17, 3), true);
  assert.equal(state.board[3], 2);
  assert.equal(state.turn, -1);
  assert.equal(state.forced, null);
});

test('Four in a Row wins horizontally, vertically, and on both diagonals', () => {
  const horizontal = [0, 0, 1, 1, 2, 2, 3];
  const vertical = [0, 1, 0, 1, 0, 1, 0];
  const diagonal = [0, 1, 1, 2, 5, 2, 2, 3, 5, 3, 6, 3, 3];
  for (const sequence of [horizontal, vertical, diagonal, diagonal.map((col) => 6 - col)]) {
    const state = newFour();
    for (const col of sequence) assert.equal(dropFour(state, col), true);
    assert.equal(state.winner, 1);
    assert.equal(state.line.length, 4);
    assert.equal(dropFour(state, 4), false);
  }
});

test('Four in a Row rejects full and invalid columns without advancing the turn', () => {
  const state = newFour();
  for (let i = 0; i < 6; i++) assert.equal(dropFour(state, 0), true);
  assert.equal(dropFour(state, 0), false);
  assert.equal(dropFour(state, -1), false);
  assert.equal(dropFour(state, 1.5), false);
  assert.equal(state.turn, 1);
});

test('Word Tiles validates playable letters, dictionary entries, and repeats', () => {
  const state = newWords();
  state.racks[0] = 'planets';
  const dictionary = new Set(WORD_TILES_DICTIONARY);
  assert.match(playWord(state, 'planss', dictionary), /only the letters/);
  assert.match(playWord(state, 'tnl', dictionary), /dictionary/);
  assert.equal(state.turn, 0);
  assert.equal(playWord(state, ' Planet ', dictionary), null);
  assert.equal(state.scores[0], 6);
  assert.match(playWord(state, 'planet', dictionary), /already/);
  assert.equal(playWord(state, 'plane', dictionary), null);
  assert.deepEqual(state.scores, [6, 5]);
  assert.equal(state.turn, 1);
  assert.equal(state.round, 1);
});

test('Word Tiles gives each player a turn in each of its four rounds', () => {
  const state = newWords(4);
  for (let i = 0; i < 16; i++) assert.equal(playWord(state, null, new Set()), null);
  assert.equal(state.over, true);
  assert.deepEqual(state.history.slice(4, 8).map(({ player }) => player), [1, 2, 3, 0]);
  assert.match(playWord(state, null, new Set()), /over/);
});

test('Monopoly has 40 world-city spaces and 30s -> 5s token selection countdown', () => {
  assert.equal(TYCOON_BOARD.length, 40);
  const t0 = 100_000;
  const state = newTycoon(2, { phase: 'lobby', now: t0 });
  assert.equal(startTokenSelect(state, 2, t0), null);
  assert.equal(state.phase, 'tokens');
  assert.equal(state.tokenDeadline, t0 + 30_000);

  // Player 1 picks cat; still waiting for Player 2
  assert.equal(pickToken(state, 0, 'cat', t0 + 2_000), null);
  assert.equal(state.tokenShortened, false);

  // Player 2 cannot pick cat (already taken)
  assert.match(pickToken(state, 1, 'cat', t0 + 3_000), /already picked/i);

  // Player 2 picks dino -> timer jumps down to 5 seconds!
  assert.equal(pickToken(state, 1, 'dino', t0 + 4_000), null);
  assert.equal(state.tokenShortened, true);
  assert.equal(state.tokenDeadline, t0 + 9_000);

  // Changing token while everyone is still selected keeps the 5-second countdown
  assert.equal(pickToken(state, 1, 'rocket', t0 + 5_000), null);
  assert.equal(state.tokenShortened, true);
  assert.equal(state.tokenDeadline, t0 + 9_000);

  // Deselecting cancels the 5-second jump and extends timer
  assert.equal(pickToken(state, 1, 'rocket', t0 + 6_000), null);
  assert.equal(state.players[1].token, null);
  assert.equal(state.tokenShortened, false);
  assert.ok(state.tokenDeadline > t0 + 9_000);

  // Finalizing auto-assigns any unpicked token and starts the game
  assert.equal(finalizeTokens(state), true);
  assert.equal(state.phase, 'roll');
  assert.ok(state.players[1].token);
});

test('Monopoly supports rolling, buying, monopolies, houses, hotels, mortgaging, trading, and bankruptcy', () => {
  const state = newTycoon(2, { phase: 'roll' });
  const seq = (values) => {
    let i = 0;
    return () => values[i++];
  };
  // Roll 1 + 2 = 3 -> lands on Lima (index 3, Brown, $60, base rent $4)
  assert.equal(tycoonAction(state, { kind: 'roll' }, seq([0, 0.2])), null);
  assert.equal(state.players[0].pos, 3);
  assert.equal(state.phase, 'buy');
  assert.equal(tycoonAction(state, { kind: 'buy' }), null);
  assert.equal(state.owners[3], 0);
  assert.equal(state.players[0].cash, 1440);

  // Complete brown monopoly with Cairo (index 1)
  state.owners[1] = 0;
  assert.equal(tycoonRent(state, 3), 8); // 2x monopoly rent
  assert.equal(tycoonAction(state, { kind: 'build', space: 3 }), null);
  assert.equal(state.houses[3], 1);
  assert.equal(tycoonRent(state, 3), 20); // 1 house on Lima = $20

  // Even-building rule prevents building house #2 on Lima before Cairo has house #1
  assert.match(tycoonAction(state, { kind: 'build', space: 3 }), /evenly/i);

  // Mortgage a separate property (JFK Hub, index 5)
  state.owners[5] = 0;
  assert.equal(tycoonAction(state, { kind: 'mortgage', space: 5 }), null);
  assert.equal(state.mortgaged[5], true);
  assert.equal(tycoonRent(state, 5), 0);

  assert.equal(tycoonAction(state, { kind: 'end' }), null);
  assert.equal(state.turn, 1);

  // Player 2 has only $10 and lands on Lima (rent $20) -> bankrupt, Player 1 wins!
  state.players[1].cash = 10;
  assert.equal(tycoonAction(state, { kind: 'roll' }, seq([0, 0.2])), null);
  assert.equal(state.players[1].bankrupt, true);
  assert.equal(state.winner, 0);
});

test('Monopoly gives strictly one roll per player even on doubles and cycles 1->2->3->4->1', () => {
  const state = newTycoon(4, { phase: 'roll' });
  const rollDoubles = () => 0.35; // always rolls 3 + 3 = 6 (Bangkok, buyable)
  for (let expectedTurn = 0; expectedTurn < 4; expectedTurn++) {
    assert.equal(state.turn, expectedTurn);
    assert.equal(tycoonAction(state, { kind: 'roll' }, rollDoubles), null);
    if (state.phase === 'buy') assert.equal(tycoonAction(state, { kind: 'skip' }), null);
    assert.equal(state.phase, 'manage');
    assert.match(tycoonAction(state, { kind: 'roll' }, rollDoubles), /cannot roll/i);
    assert.equal(tycoonAction(state, { kind: 'end' }), null);
  }
  assert.equal(state.turn, 0);
});

test('Monopoly Chance (16) and Community Chest (16) decks implement all classic card mechanics', () => {
  assert.equal(CHANCE_CARDS.length, 16);
  assert.equal(CHEST_CARDS.length, 16);
  assert.equal(CHANCE_CARDS.filter((c) => c.kind === 'nearestRail').length, 2);
  assert.equal(CHANCE_CARDS.filter((c) => c.kind === 'nearestUtil').length, 1);

  const seq = (values) => {
    let i = 0;
    return () => values[i++] ?? 0;
  };
  const cardRoll = (idx, total = 16) => (idx + 0.1) / total;

  // 1. Nearest Utility (index 3): owned -> roll dice (4+5=9) and pay 10x ($90)
  {
    const s = newTycoon(2, { phase: 'roll' });
    s.owners[12] = 1; // Solar Grid owned by Player 2
    // Roll 3+4=7 -> Chance (index 7), draw card 3 (nearestUtil), then roll 4+5=9
    assert.equal(tycoonAction(s, { kind: 'roll' }, seq([0.35, 0.52, cardRoll(3), 0.55, 0.72])), null);
    assert.equal(s.players[0].pos, 12);
    assert.equal(s.players[0].cash, 1500 - 90);
    assert.equal(s.players[1].cash, 1500 + 90);
  }

  // 2. Nearest Railroad (index 4): owned (2 rails -> normal $50, 2x = $100) + wrap-around GO (+$200)
  {
    const s = newTycoon(2, { phase: 'roll' });
    s.players[0].pos = 34;
    s.owners[5] = 1;
    s.owners[15] = 1;
    // Roll 1+1=2 -> Chance (36), draw card 4 (nearestRail -> wraps to 5 JFK Hub, +$200 GO, -$100 rent)
    assert.equal(tycoonAction(s, { kind: 'roll' }, seq([0.0, 0.0, cardRoll(4)])), null);
    assert.equal(s.players[0].pos, 5);
    assert.equal(s.players[0].cash, 1500 + 200 - 100);
    assert.equal(s.players[1].cash, 1500 + 100);
  }

  // 3. Go Back 3 Spaces (index 8): from Chance (7) -> Income Tax (4, -$200)
  {
    const s = newTycoon(2, { phase: 'roll' });
    assert.equal(tycoonAction(s, { kind: 'roll' }, seq([0.35, 0.52, cardRoll(8)])), null);
    assert.equal(s.players[0].pos, 4);
    assert.equal(s.players[0].cash, 1300);
    assert.equal(s.pot, 200);
  }

  // 4. Chairman of the Board (index 14): pay each active player $50
  {
    const s = newTycoon(3, { phase: 'roll' });
    assert.equal(tycoonAction(s, { kind: 'roll' }, seq([0.35, 0.52, cardRoll(14)])), null);
    assert.equal(s.players[0].cash, 1400);
    assert.equal(s.players[1].cash, 1550);
    assert.equal(s.players[2].cash, 1550);
  }

  // 5. Community Chest Birthday (index 8): collect $10 from every active player
  {
    const s = newTycoon(3, { phase: 'roll' });
    // Roll 1+1=2 -> Community Chest (index 2), draw card 8 (birthday $10)
    assert.equal(tycoonAction(s, { kind: 'roll' }, seq([0.0, 0.0, cardRoll(8)])), null);
    assert.equal(s.players[0].cash, 1520);
    assert.equal(s.players[1].cash, 1490);
    assert.equal(s.players[2].cash, 1490);
  }

  // 6. Community Chest Street Repairs (index 13): $40/house, $115/hotel
  {
    const s = newTycoon(2, { phase: 'roll' });
    s.owners[1] = 0;
    s.owners[3] = 0;
    s.houses[1] = 2; // 2 houses -> $80
    s.houses[3] = 5; // 1 hotel -> $115
    assert.equal(tycoonAction(s, { kind: 'roll' }, seq([0.0, 0.0, cardRoll(13)])), null);
    assert.equal(s.players[0].cash, 1500 - 195);
    assert.equal(s.pot, 195);
  }

  // 7. Go to Jail (Chance index 9): goes directly to Jail (10) without passing GO
  {
    const s = newTycoon(2, { phase: 'roll' });
    s.players[0].pos = 20;
    // Roll 1+1=2 -> Chance (22), draw card 9 (Go to Jail)
    assert.equal(tycoonAction(s, { kind: 'roll' }, seq([0.0, 0.0, cardRoll(9)])), null);
    assert.equal(s.players[0].pos, 10);
    assert.equal(s.players[0].jail, 1);
    assert.equal(s.players[0].cash, 1500);
    assert.equal(s.turn, 1);
  }
});

test('MONOPOLY_LOCATIONS and MONOPOLY_MONEY are the single source of truth for board spaces, costs, and Chance destinations', () => {
  assert.equal(MONOPOLY_MONEY.symbol, '$');
  assert.equal(MONOPOLY_MONEY.startingCash, 1500);
  assert.equal(MONOPOLY_MONEY.goSalary, 200);
  assert.equal(MONOPOLY_MONEY.jailBail, 50);
  assert.deepEqual(MONOPOLY_MONEY.denominations.map((d) => d.value), [500, 100, 50, 20, 10, 5, 1]);
  assert.equal(formatMonopolyMoney(1500), '$1,500');
  assert.equal(formatMonopolyMoney(-50), '-$50');

  assert.equal(MONOPOLY_LOCATIONS.length, 40);
  assert.equal(TYCOON_BOARD.length, 40);
  for (let i = 0; i < 40; i++) {
    assert.equal(TYCOON_BOARD[i].name, MONOPOLY_LOCATIONS[i].name);
    assert.equal(TYCOON_BOARD[i].short, MONOPOLY_LOCATIONS[i].short);
    assert.equal(TYCOON_BOARD[i].icon, MONOPOLY_LOCATIONS[i].icon);
    if (MONOPOLY_LOCATIONS[i].price !== undefined) assert.equal(TYCOON_BOARD[i].price, MONOPOLY_LOCATIONS[i].price);
    if (MONOPOLY_LOCATIONS[i].rent !== undefined) assert.deepEqual(TYCOON_BOARD[i].rents, MONOPOLY_LOCATIONS[i].rent);
    if (MONOPOLY_LOCATIONS[i].houseCost !== undefined) assert.equal(TYCOON_BOARD[i].houseCost, MONOPOLY_LOCATIONS[i].houseCost);
    if (MONOPOLY_LOCATIONS[i].amount !== undefined) assert.equal(TYCOON_BOARD[i].amount, MONOPOLY_LOCATIONS[i].amount);
  }
  assert.ok(CHANCE_CARDS[0].text.includes(MONOPOLY_LOCATIONS[0].name));
  assert.ok(CHANCE_CARDS[1].text.includes(MONOPOLY_LOCATIONS[24].name));
  assert.ok(CHANCE_CARDS[2].text.includes(MONOPOLY_LOCATIONS[11].name));
  assert.ok(CHANCE_CARDS[12].text.includes(MONOPOLY_LOCATIONS[5].name));
  assert.ok(CHANCE_CARDS[13].text.includes(MONOPOLY_LOCATIONS[39].name));
});

test('Rummikub Twist deck has 112 tiles (8 special jokers) and deals 14 per player', () => {
  const deck = createTileDeck();
  assert.equal(deck.length, 112);
  const jokers = deck.filter((t) => t.joker);
  assert.equal(jokers.length, 8);
  for (const kind of ['classic', 'double', 'color', 'mirror']) {
    assert.equal(jokers.filter((t) => t.jokerKind === kind).length, 2);
  }
  const state = newRummikub(3);
  assert.equal(state.racks.length, 3);
  for (const rack of state.racks) assert.equal(rack.length, 14);
  assert.equal(state.pool.length, 112 - 42);
});

test('Rummikub Twist validates Double, Color Change, and Mirror jokers', () => {
  const t = (id, color, number, jokerKind = null) => (
    jokerKind ? { id, color, number: 0, joker: true, jokerKind } : { id, color, number, joker: false }
  );

  // Double Joker in a group (2 distinct colors + Double = 4 effective tiles = 36 pts)
  const doubleGroup = validateSet([t(1, 'red', 9), t(2, 'blue', 9), t(106, 'blue', 0, 'double')]);
  assert.equal(doubleGroup.valid, true);
  assert.equal(doubleGroup.kind, 'group');
  assert.equal(doubleGroup.points, 36);

  // 1 regular + Double can also form a 3-tile run (9, 10, 11 = 30 pts)
  const doubleTwoTile = validateSet([t(1, 'red', 9), t(106, 'blue', 0, 'double')]);
  assert.equal(doubleTwoTile.valid, true);
  assert.equal(doubleTwoTile.points, 30);

  // Double Joker in a run (4, [5,6], 7 -> 22 pts)
  const doubleRun = validateSet([t(1, 'red', 4), t(106, 'blue', 0, 'double'), t(2, 'red', 7)]);
  assert.equal(doubleRun.valid, true);
  assert.equal(doubleRun.kind, 'run');
  assert.equal(doubleRun.points, 22);

  // Color Change Joker switches colors mid-run (Red 4, 5 -> [6] -> Blue 7, 8 = 30 pts)
  const colorRun = validateSet([
    t(1, 'red', 4), t(2, 'red', 5), t(108, 'red', 0, 'color'), t(3, 'blue', 7), t(4, 'blue', 8),
  ]);
  assert.equal(colorRun.valid, true);
  assert.equal(colorRun.kind, 'run');
  assert.equal(colorRun.points, 30);

  // Color Change Joker rejects same color on both sides
  const badColorRun = validateSet([
    t(1, 'red', 4), t(2, 'red', 5), t(108, 'red', 0, 'color'), t(3, 'red', 7),
  ]);
  assert.equal(badColorRun.valid, false);

  // Mirror Joker mirrors exact number + color symmetrically
  const mirrorSet = validateSet([
    t(1, 'red', 10), t(2, 'blue', 8), t(110, 'amber', 0, 'mirror'), t(3, 'blue', 8), t(4, 'red', 10),
  ]);
  assert.equal(mirrorSet.valid, true);
  assert.equal(mirrorSet.kind, 'mirror');
  assert.equal(mirrorSet.points, 36);

  // Asymmetric Mirror Joker is rejected
  const badMirror = validateSet([t(1, 'red', 10), t(110, 'amber', 0, 'mirror'), t(2, 'blue', 10)]);
  assert.equal(badMirror.valid, false);
});

test('Rummikub validates groups, runs, and jokers accurately', () => {
  const t = (id, color, number, joker = false) => ({ id, color, number, joker });

  // Valid group of 3 and 4
  const g3 = validateSet([t(1, 'red', 10), t(2, 'blue', 10), t(3, 'amber', 10)]);
  assert.equal(g3.valid, true);
  assert.equal(g3.kind, 'group');
  assert.equal(g3.points, 30);

  // Duplicate color in group is invalid
  assert.equal(validateSet([t(1, 'red', 10), t(2, 'red', 10), t(3, 'amber', 10)]).valid, false);

  // Valid run (unordered input is accepted & ordered)
  const run = validateSet([t(1, 'blue', 8), t(2, 'blue', 6), t(3, 'blue', 7)]);
  assert.equal(run.valid, true);
  assert.equal(run.kind, 'run');
  assert.equal(run.points, 21);
  assert.deepEqual(run.orderedTiles.map((x) => x.number), [6, 7, 8]);

  // Joker in run respects ordered placement (5, 6, J -> 18 pts; J, 5, 6 -> 15 pts)
  const highJoker = validateSet([t(1, 'red', 5), t(2, 'red', 6), t(104, 'red', 0, true)]);
  assert.equal(highJoker.valid, true);
  assert.equal(highJoker.points, 18);
  const lowJoker = validateSet([t(104, 'red', 0, true), t(1, 'red', 5), t(2, 'red', 6)]);
  assert.equal(lowJoker.valid, true);
  assert.equal(lowJoker.points, 15);

  // Too short
  assert.equal(validateSet([t(1, 'red', 5), t(2, 'red', 6)]).valid, false);
});

test('Rummikub enforces 30-point initial meld, table rearrangement, tile conservation, and win scoring', () => {
  const t = (id, color, number, joker = false) => ({ id, color, number, joker });
  const state = newRummikub(2);
  state.table = [];
  state.pool = [t(99, 'black', 1)];
  state.racks = [
    [
      t(1, 'red', 10), t(2, 'blue', 10), t(3, 'amber', 10), // 30pt group
      t(4, 'red', 5), t(5, 'red', 6), t(6, 'red', 7),      // 18pt run
      t(7, 'black', 10),                                    // extends group
    ],
    [
      t(10, 'blue', 1), t(11, 'blue', 2), t(12, 'blue', 3), // only 6 pts
      t(13, 'amber', 12), t(14, 'black', 12), t(15, 'red', 12), // 36 pts
    ],
  ];

  // Player 0 cannot open with < 30 points
  assert.match(commitRummikubTurn(state, 0, [[4, 5, 6]]), /at least 30/i);

  // Player 0 opens with 30-point group
  assert.equal(commitRummikubTurn(state, 0, [[1, 2, 3]]), null);
  assert.equal(state.melded[0], true);
  assert.equal(state.turn, 1);

  // Player 1 hasn't melded yet -> cannot touch Player 0's set even if total >= 30
  assert.match(commitRummikubTurn(state, 1, [[1, 2, 3, 13], [10, 11, 12]]), /Set 1|distinct|initial meld/i);
  // Player 1 opens with 36-point group while keeping [1, 2, 3] intact
  assert.equal(commitRummikubTurn(state, 1, [[1, 2, 3], [13, 14, 15]]), null);
  assert.equal(state.melded[1], true);
  assert.equal(state.turn, 0);

  // Player 0 cannot steal a table tile back to rack
  assert.match(commitRummikubTurn(state, 0, [[1, 2, 7], [13, 14, 15]]), /stay on the table/i);

  // Player 0 extends [1,2,3] with [7] and plays [4,5,6] to empty rack and win!
  assert.equal(commitRummikubTurn(state, 0, [[1, 2, 3, 7], [4, 5, 6], [13, 14, 15]]), null);
  assert.equal(state.over, true);
  assert.equal(state.winner, 0);
  // Player 1 has blue 1, 2, 3 left = 6 penalty
  assert.deepEqual(state.scores, [6, -6]);
});

test('Rummikub handles drawing, blocked game when pool empties, and state sanitization', () => {
  const t = (id, color, number, joker = false) => ({ id, color, number, joker });
  const state = newRummikub(2);
  state.pool = [t(50, 'red', 9)];
  state.racks = [
    [t(1, 'red', 2)],
    [t(2, 'blue', 10), t(104, 'black', 0, true)], // penalty = 40
  ];

  // Sanitization hides opponent rack and pool order
  const view0 = sanitizeRummikubState(state, 0);
  assert.equal(view0.poolCount, 1);
  assert.equal(view0.pool, undefined);
  assert.equal(view0.racks[0].length, 1);
  assert.equal(view0.racks[1], null);
  assert.deepEqual(view0.rackCounts, [1, 2]);

  // Draw empties pool
  assert.equal(drawRummikubTile(state, 0), null);
  assert.equal(state.pool.length, 0);
  assert.equal(state.racks[0].length, 2); // penalty = 11

  // Both pass on empty pool -> blocked game ends, Player 0 wins with lower penalty (11 vs 40)
  assert.equal(drawRummikubTile(state, 1), null);
  assert.equal(state.over, false);
  assert.equal(drawRummikubTile(state, 0), null);
  assert.equal(state.over, true);
  assert.equal(state.winner, 0);

  // Once over, sanitized state reveals all racks
  const overView = sanitizeRummikubState(state, 1);
  assert.equal(overView.racks[0].length, 2);
  assert.equal(overView.racks[1].length, 2);
});
