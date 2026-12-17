(() => {
  const SIZE = 8;
  const inside = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  const opponent = (player) => 3 - player;

  function newCheckers() {
    return {
      board: Array.from({ length: 64 }, (_, i) => {
        const r = Math.floor(i / SIZE), c = i % SIZE;
        return (r + c) % 2 ? (r < 3 ? -1 : r > 4 ? 1 : 0) : 0;
      }),
      turn: 1, forced: null, winner: null, quiet: 0, draw: false,
    };
  }

  function checkerMoves(state) {
    const { board, turn, forced } = state;
    const jumps = [], steps = [];
    if (state.winner || state.draw) return [];
    for (let from = 0; from < board.length; from++) {
      const piece = board[from];
      if (Math.sign(piece) !== turn || (forced !== null && forced !== from)) continue;
      const r = Math.floor(from / SIZE), c = from % SIZE;
      for (const dr of (Math.abs(piece) === 2 ? [-1, 1] : [-turn])) {
        for (const dc of [-1, 1]) {
          const nr = r + dr, nc = c + dc;
          if (!inside(nr, nc)) continue;
          const near = nr * SIZE + nc;
          const jr = nr + dr, jc = nc + dc, far = jr * SIZE + jc;
          if (!board[near] && forced === null) steps.push({ from, to: near });
          else if (Math.sign(board[near]) === -turn && inside(jr, jc) && !board[far]) {
            jumps.push({ from, to: far, capture: near });
          }
        }
      }
    }
    return jumps.length ? jumps : steps;
  }

  function moveChecker(state, from, to) {
    const move = checkerMoves(state).find((entry) => entry.from === from && entry.to === to);
    if (!move) return false;
    const { board, turn } = state;
    const piece = board[from];
    const crowned = Math.abs(piece) === 1 && Math.floor(to / SIZE) === (turn === 1 ? 0 : 7);
    const captured = move.capture !== undefined;
    board[from] = 0;
    board[to] = crowned ? turn * 2 : piece;
    if (captured) board[move.capture] = 0;
    state.quiet = captured || Math.abs(piece) === 1 ? 0 : state.quiet + 1;
    if (captured && !crowned) {
      state.forced = to;
      if (checkerMoves(state).length) return true;
    }
    state.forced = null;
    state.turn = -turn;
    if (!checkerMoves(state).length) state.winner = turn;
    else if (state.quiet >= 80) state.draw = true;
    return true;
  }

  const ROWS = 6, COLS = 7;
  function newFour() {
    return { board: Array.from({ length: ROWS }, () => Array(COLS).fill(0)), turn: 1, winner: null, line: [], draw: false, last: null };
  }

  function dropFour(state, col) {
    if (!Number.isInteger(col) || col < 0 || col >= COLS || state.winner || state.draw || state.board[0][col]) return false;
    let row = ROWS - 1;
    while (state.board[row][col]) row--;
    state.board[row][col] = state.turn;
    state.last = [row, col];
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      const line = [[row, col]];
      for (const sign of [-1, 1]) {
        let r = row + dr * sign, c = col + dc * sign;
        while (state.board[r]?.[c] === state.turn) {
          line.push([r, c]);
          r += dr * sign;
          c += dc * sign;
        }
      }
      if (line.length >= 4) {
        state.winner = state.turn;
        state.line = line;
        return true;
      }
    }
    state.draw = state.board[0].every(Boolean);
    if (!state.draw) state.turn = opponent(state.turn);
    return true;
  }

  const wordRacks = 'planets retains gardens creates painter streams friends boarder startle routesd garment splayed matters toaster'.split(' ');
  function newWords(players = 2, random = Math.random) {
    function shuffle(items) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      return items;
    }
    const racks = shuffle([...wordRacks]).slice(0, 4).map((rack) => shuffle([...rack]).join(''));
    return { scores: Array(players).fill(0), racks, round: 0, turn: 0, history: [], over: false };
  }

  function playWord(state, input, dictionary) {
    if (state.over) return 'This match is over.';
    const word = input === null ? null : input.trim().toLowerCase();
    if (word !== null) {
      if (!/^[a-z]{3,7}$/.test(word)) return 'Enter a word of 3 to 7 letters.';
      const letters = [...state.racks[state.round]];
      for (const letter of word) {
        const i = letters.indexOf(letter);
        if (i === -1) return 'Use only the letters on this rack, each tile once.';
        letters.splice(i, 1);
      }
      if (!dictionary.has(word)) return 'That word isn’t in the game dictionary.';
      if (state.history.some((entry) => entry.round === state.round && entry.word === word)) return 'That word has already been played this round.';
    }
    const points = word?.length ?? 0;
    state.history.push({ round: state.round, player: state.turn, word, points });
    state.scores[state.turn] += points;
    const count = state.scores.length;
    if (state.history.length % count === 0) {
      state.round++;
      state.over = state.round === state.racks.length;
      state.turn = state.round % count;
    } else {
      state.turn = (state.turn + 1) % count;
    }
    return null;
  }

  const rules = { newCheckers, checkerMoves, moveChecker, newFour, dropFour, newWords, playWord };
  if (typeof module === 'object' && module.exports) module.exports = rules;
  else globalThis.BoardGameRules = rules;
})();
