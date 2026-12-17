const { test } = require('node:test');
const assert = require('node:assert/strict');
const { newCheckers, checkerMoves, moveChecker, newFour, dropFour, newWords, playWord } = require('../game-rules.js');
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
