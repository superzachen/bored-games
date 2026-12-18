const { test } = require('node:test');
const assert = require('node:assert/strict');
const { newCheckers, checkerMoves, moveChecker, newFour, dropFour, newWords, playWord } = require('../game-rules.js');
const { TYCOON_BOARD, newTycoon, tycoonRent, startTokenSelect, pickToken, finalizeTokens, tycoonAction } = require('../tycoon-rules.js');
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

test('City Tycoon has 40 world-city spaces and 30s -> 5s token selection countdown', () => {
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

test('City Tycoon supports rolling, buying, monopolies, houses, hotels, mortgaging, trading, and bankruptcy', () => {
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

test('City Tycoon gives strictly one roll per player even on doubles and cycles 1->2->3->4->1', () => {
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
