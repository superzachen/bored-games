(() => {
  const { newCheckers, checkerMoves, moveChecker, newFour, dropFour, newWords, playWord } = BoardGameRules;
  const { newTycoon } = TycoonRules;
  const { newRummikub } = RummikubRules;
  const dialog = document.querySelector('#game-dialog');
  const title = document.querySelector('#play-title');
  const help = document.querySelector('#play-help');
  const banner = document.querySelector('#room-banner');
  const status = document.querySelector('#play-status');
  const notice = document.querySelector('#play-notice');
  const area = document.querySelector('#play-area');
  const restart = document.querySelector('#play-restart');
  const fullscreenBtn = document.querySelector('#play-fullscreen');
  const soundBtn = document.querySelector('#play-sound');
  const canvasStage = document.querySelector('#canvas-stage');
  const gameCanvas = document.querySelector('#game-canvas');
  const dictionary = new Set(WORD_TILES_DICTIONARY);
  const gameKeys = ['chess', 'checkers', 'four', 'words', 'tycoon', 'rummikub'];
  const names = ['Chess', 'Checkers', 'Four in a Row', 'Word Tiles', 'City Tycoon', 'Rummikub'];
  const instructions = [
    'Select a piece, then a highlighted square. White moves first.',
    'Red moves first. Captures are mandatory. Keep jumping with the same piece when possible.',
    'Choose a column to drop a disc. Get four in a line horizontally, vertically, or diagonally.',
    'Take turns making one word from the shared rack. Each letter is worth one point. Highest score after four rounds wins.',
    'Roll dice, buy properties, complete color sets to build houses, and be the last player standing.',
    'Form runs (same color, consecutive numbers) and groups (same number, distinct colors) of 3+ tiles. Open with 30+ points, then rearrange the table and clear your rack first.',
  ];
  const pieces = { p: ['Pawn', '♟'], r: ['Rook', '♜'], n: ['Knight', '♞'], b: ['Bishop', '♝'], q: ['Queen', '♛'], k: ['King', '♚'] };
  let game, state, selected, promotion, players = 2;
  let online = null;
  let onlineChessMeta = { last: null, threefold: false };

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function storageGet(key) {
    try { return sessionStorage.getItem(key); } catch { return null; }
  }

  function storageSet(key, value) {
    try { sessionStorage.setItem(key, value); } catch { /* ignore storage errors */ }
  }

  function setRoomParam(code) {
    if (!history.replaceState || location.protocol === 'file:') return;
    const url = new URL(location.href);
    if (code) url.searchParams.set('room', code);
    else url.searchParams.delete('room');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  }

  function isAvailable() {
    return (location.protocol === 'http:' || location.protocol === 'https:') && typeof WebSocket === 'function';
  }

  function wsUrl() {
    return `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`;
  }

  function sendOnline(payload) {
    if (!online || online.ws.readyState !== WebSocket.OPEN) {
      roomNotice('Not connected. Your move was not sent.');
      return;
    }
    online.ws.send(JSON.stringify(payload));
  }

  function leaveOnline({ clearUrl = true } = {}) {
    if (!online) return;
    const session = online;
    online = null;
    onlineChessMeta = { last: null, threefold: false };
    session.manualClose = true;
    clearTimeout(session.reconnectTimer);
    if (session.ws.readyState === 1) {
      session.ws.send(JSON.stringify({ type: 'leave' }));
    }
    session.ws.close();
    banner.hidden = true;
    banner.innerHTML = '';
    if (restart) restart.textContent = 'Restart';
    if (clearUrl) setRoomParam(null);
  }

  function start() {
    leaveOnline();
    TycoonUI.resetUiState();
    RummikubUI.resetUiState();
    selected = null;
    promotion = null;
    notice.textContent = '';
    state = [
      () => new Chess(),
      newCheckers,
      newFour,
      () => newWords(players),
      () => newTycoon(players, { phase: 'lobby' }),
      () => newRummikub(players),
    ][game]();
    title.textContent = names[game];
    help.textContent = instructions[game];
    render();
  }

  function syncOnlineState(room) {
    game = Math.max(0, gameKeys.indexOf(room.game));
    selected = null;
    promotion = null;
    if (room.game === 'chess') {
      state = new Chess(room.state.fen);
      onlineChessMeta = { last: room.state.last || null, threefold: Boolean(room.state.threefold) };
    } else {
      state = room.state;
      onlineChessMeta = { last: null, threefold: false };
    }
  }

  function currentTurnSeat() {
    if (!online || !online.room.ready) return null;
    if (game === 0) return state.isGameOver() || onlineChessMeta.threefold ? null : (state.turn() === 'w' ? 1 : 2);
    if (game === 1) return state.winner || state.draw ? null : (state.turn === 1 ? 1 : 2);
    if (game === 2) return state.winner || state.draw ? null : state.turn;
    if (game === 3) return state.over ? null : state.turn + 1;
    if (game === 4) return state.winner !== null ? null : state.turn + 1;
    if (game === 5) return state.over ? null : state.turn + 1;
    return null;
  }

  function seatSideLabel(gameKey, seat) {
    if (gameKey === 'chess') return seat === 1 ? 'White' : 'Black';
    if (gameKey === 'checkers') return seat === 1 ? 'Red' : 'Black';
    if (gameKey === 'four') return seat === 1 ? 'Gold' : 'Coral';
    return `P${seat}`;
  }

  function seatDotClass(gameKey, seat) {
    if (gameKey === 'four') return `room-dot-${seat}`;
    if (gameKey === 'tycoon' || gameKey === 'rummikub') return `room-dot-words-${seat}`;
    return `room-dot-${gameKey}-${seat}`;
  }

  function seatDisplayName(seat) {
    if (!online) return `Player ${seat}`;
    const entry = online.room.players[seat - 1];
    return entry?.name || `Player ${seat}`;
  }

  function renderRoomBanner() {
    if (!online) {
      banner.hidden = true;
      banner.innerHTML = '';
      return;
    }
    const { code, seat, room } = online;
    const activeSeat = currentTurnSeat();
    const pills = room.players.map((player, index) => {
      const num = index + 1;
      const isTurn = activeSeat === num;
      const label = player
        ? `${escapeHtml(player.name)}${num === seat ? ' (you)' : ''}${player.connected ? '' : ' · offline'}`
        : 'Waiting for friend…';
      return `<span class="room-player${isTurn ? ' active' : ''}"><span class="room-dot ${seatDotClass(room.game, num)}${player?.connected ? '' : ' room-dot-off'}" aria-hidden="true"></span>${seatSideLabel(room.game, num)}: ${label}</span>`;
    }).join('');
    banner.hidden = false;
    banner.innerHTML = `
      <div class="room-banner-top">
        <span class="room-code-pill">Room <code>${escapeHtml(code)}</code></span>
        <button type="button" class="button button-outline" data-copy-link>Copy invite link</button>
      </div>
      <div class="room-players">${pills}</div>`;
  }

  function render() {
    if (game === 5) {
      RummikubUI.render({
        ...gameContext(), canvas: gameCanvas,
        exitGame: () => canvasStage.close(),
        retry: () => reconnectRoom(online),
        toggleFullscreen: toggleCanvasFullscreen,
        changePlayers: (n) => { players = n; start(); },
      });
      return;
    }
    dialog.classList.toggle('dialog-wide', game === 4);
    renderRoomBanner();
    [renderChess, renderCheckers, renderFour, renderWords, renderTycoon][game]();
  }

  function renderChess() {
    const side = state.turn() === 'w' ? 'White' : 'Black';
    const otherSide = side === 'White' ? 'Black' : 'White';
    const threefold = online ? onlineChessMeta.threefold : state.isThreefoldRepetition();
    const result = state.isCheckmate() ? `${otherSide} wins by checkmate.`
      : state.isStalemate() ? 'Draw by stalemate.'
      : state.isInsufficientMaterial() ? 'Draw by insufficient material.'
      : threefold ? 'Draw by threefold repetition.'
      : state.isDrawByFiftyMoves() ? 'Draw by the fifty-move rule.' : '';

    let canPlay = !result;
    if (online) {
      const { seat, room } = online;
      const myColor = seat === 1 ? 'w' : 'b';
      const opponent = room.players[seat === 1 ? 1 : 0];
      canPlay = Boolean(room.ready && !result && state.turn() === myColor);
      if (restart) restart.textContent = result ? 'Rematch' : 'Restart';
      if (!room.ready) {
        status.textContent = `Waiting for a second player… Share code ${room.code} or copy the invite link.`;
      } else if (result) {
        status.textContent = state.isCheckmate()
          ? (state.turn() !== myColor ? 'You win by checkmate!' : `${opponent?.name || otherSide} wins by checkmate.`)
          : result;
      } else if (promotion) {
        status.textContent = `${side}: choose a promotion piece.`;
      } else if (opponent && !opponent.connected) {
        status.textContent = `${opponent.name} disconnected — waiting for them to reconnect…`;
      } else if (state.turn() === myColor) {
        status.textContent = `Your turn (${side})${state.isCheck() ? ' · Check!' : ''}`;
      } else {
        status.textContent = `Waiting for ${opponent?.name || side} (${side})…${state.isCheck() ? ' · Check!' : ''}`;
      }
    } else {
      if (restart) restart.textContent = 'Restart';
      status.textContent = result || (promotion ? `${side}: choose a promotion piece.` : `${side} to move${state.isCheck() ? ' · Check!' : ''}`);
    }

    const moves = !canPlay || !selected ? [] : state.moves({ square: selected, verbose: true });
    const last = online ? onlineChessMeta.last : state.history({ verbose: true }).at(-1);
    const flipped = Boolean(online && online.seat === 2);
    const board = state.board();
    const rowOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const colOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const squares = rowOrder.flatMap((r) => colOrder.map((c) => {
      const piece = board[r][c];
      const cell = `${'abcdefgh'[c]}${8 - r}`;
      const label = piece ? `${cell}, ${piece.color === 'w' ? 'White' : 'Black'} ${pieces[piece.type][0]}` : `${cell}, empty`;
      const marker = piece ? `<span class="chess-piece chess-${piece.color}" aria-hidden="true">${pieces[piece.type][1]}</span>` : '';
      return square({ cell, label, marker, r, c, active: selected === cell, target: moves.some((move) => move.to === cell), last: last?.from === cell || last?.to === cell, disabled: Boolean(!canPlay || promotion) });
    })).join('');
    const choices = promotion ? `<div class="promotion" aria-label="Promote pawn">${['q', 'r', 'b', 'n'].map((type) => `<button class="button button-outline" data-promote="${type}" type="button">${pieces[type][0]}</button>`).join('')}</div>` : '';
    area.innerHTML = `<div class="square-board">${squares}</div>${choices}`;
  }

  function square({ cell, label, marker, r, c, active, target, last, disabled }) {
    return `<button type="button" data-cell="${cell}" class="board-square ${(r + c) % 2 ? 'square-dark' : 'square-light'}${active ? ' selected' : ''}${target ? ' target' : ''}${last ? ' last-move' : ''}" aria-label="${label}${target ? ', legal move' : ''}" aria-pressed="${Boolean(active)}" ${disabled ? 'disabled' : ''}>${marker}</button>`;
  }

  function chessClick(cell) {
    const from = selected;
    const piece = state.get(cell);
    const move = from && state.moves({ square: from, verbose: true }).find((option) => option.to === cell);
    if (move?.promotion) {
      promotion = { from, to: cell };
    } else if (move) {
      if (online) {
        sendOnline({ type: 'move', from, to: cell });
        selected = null;
      } else {
        state.move({ from, to: cell });
        selected = null;
      }
    } else {
      const allowedColor = online ? (online.seat === 1 ? 'w' : 'b') : state.turn();
      selected = piece?.color === allowedColor && state.turn() === allowedColor && from !== cell ? cell : null;
    }
  }

  const checkerSide = (side) => side === 1 ? 'Red' : 'Black';
  function renderCheckers() {
    const moves = checkerMoves(state);
    const myTurnValue = online ? (online.seat === 1 ? 1 : -1) : state.turn;
    const isOver = Boolean(state.winner || state.draw);
    const canPlay = online ? Boolean(online.room.ready && !isOver && state.turn === myTurnValue) : !isOver;
    selected = canPlay ? (state.forced ?? selected) : null;
    const side = checkerSide(state.turn);
    const mustCapture = moves.some((move) => move.capture !== undefined);

    if (online) {
      const { seat, room } = online;
      const opponent = room.players[seat === 1 ? 1 : 0];
      if (restart) restart.textContent = isOver ? 'Rematch' : 'Restart';
      if (!room.ready) {
        status.textContent = `Waiting for a second player… Share code ${room.code} or copy the invite link.`;
      } else if (state.winner) {
        status.textContent = state.winner === myTurnValue ? `You win! (${checkerSide(myTurnValue)})` : `${opponent?.name || checkerSide(state.winner)} wins.`;
      } else if (state.draw) {
        status.textContent = 'Draw after 80 moves without a capture or a man moving.';
      } else if (opponent && !opponent.connected) {
        status.textContent = `${opponent.name} disconnected — waiting for them to reconnect…`;
      } else if (state.turn === myTurnValue) {
        status.textContent = state.forced !== null
          ? 'Your turn — continue the jump!'
          : `Your turn (${side})${mustCapture ? ' · Capture required' : ''}`;
      } else {
        status.textContent = `Waiting for ${opponent?.name || side} (${side})…`;
      }
    } else {
      if (restart) restart.textContent = 'Restart';
      status.textContent = state.winner ? `${checkerSide(state.winner)} wins.` : state.draw ? 'Draw after 80 moves without a capture or a man moving.'
        : state.forced !== null ? `${side} must continue the jump.` : `${side} to move${mustCapture ? ' · Capture required' : ''}`;
    }

    const flipped = Boolean(online && online.seat === 2);
    const order = Array.from({ length: 64 }, (_, i) => (flipped ? 63 - i : i));
    const squares = order.map((cell) => {
      const piece = state.board[cell];
      const r = Math.floor(cell / 8), c = cell % 8;
      const label = `${'abcdefgh'[c]}${8 - r}, ${piece ? `${checkerSide(Math.sign(piece))} ${Math.abs(piece) === 2 ? 'king' : 'checker'}` : 'empty'}`;
      const marker = piece ? `<span class="checker checker-${piece > 0 ? 'red' : 'black'}" aria-hidden="true">${Math.abs(piece) === 2 ? '♛' : ''}</span>` : '';
      return square({ cell, label, marker, r, c, active: selected === cell, target: canPlay && moves.some((move) => move.from === selected && move.to === cell), disabled: (r + c) % 2 === 0 || !canPlay });
    }).join('');
    area.innerHTML = `<div class="square-board">${squares}</div>`;
  }

  function checkersClick(cell) {
    const to = Number(cell);
    const moves = checkerMoves(state);
    if (selected !== null && moves.some((move) => move.from === selected && move.to === to)) {
      if (online) {
        sendOnline({ type: 'move', from: selected, to });
        selected = null;
      } else if (moveChecker(state, selected, to)) {
        selected = state.forced;
      }
    } else if (state.forced === null) {
      selected = selected !== to && moves.some((move) => move.from === to) ? to : null;
    }
  }

  const discSide = (side) => side === 1 ? 'Gold' : 'Coral';
  function renderFour() {
    let canPlay = true;
    if (online) {
      const { seat, room } = online;
      const opponent = room.players[seat === 1 ? 1 : 0];
      canPlay = Boolean(room.ready && !state.winner && !state.draw && state.turn === seat);
      if (restart) restart.textContent = state.winner || state.draw ? 'Rematch' : 'Restart';
      if (!room.ready) {
        status.textContent = `Waiting for a second player… Share code ${room.code} or copy the invite link.`;
      } else if (state.winner) {
        status.textContent = state.winner === seat ? `You win! (${discSide(seat)})` : `${opponent?.name || discSide(state.winner)} wins!`;
      } else if (state.draw) {
        status.textContent = 'Draw — the board is full.';
      } else if (opponent && !opponent.connected) {
        status.textContent = `${opponent.name} disconnected — waiting for them to reconnect…`;
      } else if (state.turn === seat) {
        status.textContent = `Your turn (${discSide(seat)})`;
      } else {
        status.textContent = `Waiting for ${opponent?.name || discSide(state.turn)} (${discSide(state.turn)})…`;
      }
    } else {
      if (restart) restart.textContent = 'Restart';
      status.textContent = state.winner ? `${discSide(state.winner)} wins!` : state.draw ? 'Draw — the board is full.' : `${discSide(state.turn)} to move`;
    }

    area.innerHTML = `<div class="four-board">${Array.from({ length: 7 }, (_, col) => {
      const full = Boolean(state.board[0][col]);
      const discs = state.board.map((row, r) => {
        const value = row[col];
        const win = state.line.some(([wr, wc]) => wr === r && wc === col);
        const last = state.last?.[0] === r && state.last?.[1] === col;
        return `<span class="disc ${value ? `disc-${value}` : ''}${win ? ' disc-win' : ''}${last ? ' disc-last' : ''}"></span>`;
      }).join('');
      const column = state.board.map((row) => row[col] ? discSide(row[col]) : 'empty').join(', ');
      return `<button class="four-column" type="button" data-cell="${col}" aria-label="Column ${col + 1}${full ? ', full' : ''}. From top: ${column}" ${full || state.winner || state.draw || !canPlay ? 'disabled' : ''}><span aria-hidden="true">${col + 1}</span>${discs}</button>`;
    }).join('')}</div>`;
  }

  function renderWords() {
    const high = Math.max(...state.scores);
    const winners = state.scores.flatMap((score, player) => score === high ? [seatDisplayName(player + 1)] : []);
    let canPlay = !state.over;

    if (online) {
      const { seat, room } = online;
      const missing = room.players.filter((p) => !p).length;
      const activePlayer = room.players[state.turn];
      canPlay = Boolean(room.ready && !state.over && state.turn + 1 === seat);
      if (restart) restart.textContent = state.over ? 'Rematch' : 'Restart';
      if (!room.ready) {
        status.textContent = `Waiting for ${missing} more ${missing === 1 ? 'player' : 'players'}… Share code ${room.code} or copy the invite link.`;
      } else if (state.over) {
        status.textContent = winners.length === 1 ? `${winners[0]} wins with ${high} points!` : `Tie at ${high} points: ${winners.join(', ')}.`;
      } else if (state.turn + 1 === seat) {
        status.textContent = `Round ${state.round + 1} of ${state.racks.length} · Your turn!`;
      } else {
        status.textContent = `Round ${state.round + 1} of ${state.racks.length} · Waiting for ${activePlayer?.name || `Player ${state.turn + 1}`}…`;
      }
    } else {
      if (restart) restart.textContent = 'Restart';
      status.textContent = state.over ? (winners.length === 1 ? `${winners[0]} wins with ${high} points!` : `Tie at ${high} points: ${winners.join(', ')}.`) : `Round ${state.round + 1} of ${state.racks.length} · Player ${state.turn + 1}’s turn`;
    }

    const scores = `<ul class="word-scores" aria-label="Scores">${state.scores.map((score, i) => `<li>${escapeHtml(seatDisplayName(i + 1))}: <strong>${score}</strong></li>`).join('')}</ul>`;
    const options = online ? '' : `<label class="player-option" for="word-players">Players in a new match <select id="word-players">${[2, 3, 4].map((count) => `<option${count === players ? ' selected' : ''}>${count}</option>`).join('')}</select></label>`;
    const controls = state.over ? '' : `<div class="word-rack" aria-label="Letter rack">${[...state.racks[state.round]].map((letter, i) => `<button class="word-tile" type="button" data-letter="${letter}" aria-label="Add ${letter.toUpperCase()}, tile ${i + 1}" ${canPlay ? '' : 'disabled'}>${letter.toUpperCase()}</button>`).join('')}</div>
      <form id="word-form"><label for="word-input">${canPlay ? 'Your word' : 'Waiting for your turn…'}</label><input id="word-input" name="word" maxlength="7" autocomplete="off" autocapitalize="none" spellcheck="false" ${canPlay ? '' : 'disabled'}><button class="button button-primary" type="submit" ${canPlay ? '' : 'disabled'}>Play word</button><button class="button button-outline" type="button" id="word-pass" ${canPlay ? '' : 'disabled'}>Pass</button></form>`;
    const entries = state.history.filter((entry) => state.over || entry.round === state.round);
    const history = entries.length ? `<ul class="word-history" aria-label="${state.over ? 'Match history' : 'Words played this round'}">${entries.map((entry) => `<li>${state.over ? `Round ${entry.round + 1} · ` : ''}${escapeHtml(seatDisplayName(entry.player + 1))}: ${entry.word ? `${escapeHtml(entry.word)} (+${entry.points})` : 'passed'}</li>`).join('')}</ul>` : '';
    area.innerHTML = `${options}${scores}${controls}${history}`;
  }

  function submitWord(word) {
    if (online) {
      sendOnline({ type: 'move', word });
      return;
    }
    const error = playWord(state, word, dictionary);
    notice.textContent = error || '';
    if (!error) render();
    (area.querySelector('#word-input') || restart)?.focus();
  }

  function triggerRestart() {
    if (online) {
      sendOnline({ type: 'restart' });
      return;
    }
    if (game === 3) players = Number(area.querySelector('#word-players')?.value || players);
    if (game === 4) players = Number(area.querySelector('#tycoon-players')?.value || players);
    start();
  }

  canvasStage.addEventListener('close', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.documentElement.classList.remove('bg-fs-lock');
    RummikubUI.resetUiState();
    leaveOnline();
    syncSoundButton();
  });

  function openGameSurface() {
    if (game === 5) {
      if (!canvasStage.open) canvasStage.showModal();
      document.documentElement.classList.add('bg-fs-lock');
    } else if (!dialog.open) dialog.showModal();
  }

  async function toggleCanvasFullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    } else if (typeof document.documentElement.requestFullscreen === 'function') {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
  }

  function gameContext() {
    return {
      state,
      online,
      area,
      status,
      notice,
      restart,
      players,
      seatDisplayName,
      sendOnline,
      rerender: render,
      restartGame: triggerRestart,
      setPlayers: (n) => { players = n; },
    };
  }

  function renderTycoon() {
    TycoonUI.render(gameContext());
  }

  function roomNotice(message) {
    notice.textContent = message;
    if (canvasStage.open) RummikubUI.repaint();
  }

  async function reconnectRoom(session) {
    if (!session || session !== online || session.manualClose || session.connecting) return;
    clearTimeout(session.reconnectTimer);
    session.connecting = true;
    session.connection = 'reconnecting';
    roomNotice('Connection lost — reconnecting…');
    if (canvasStage.open) render();
    try {
      await connectRoom({ type: 'join', code: session.code, token: session.token }, session);
    } catch {
      if (session !== online) return;
      session.connecting = false;
      session.connection = 'offline';
      roomNotice('Could not reconnect to the room.');
      if (canvasStage.open) render();
    }
  }

  function connectRoom(initialPayload, reconnect = null) {
    if (!isAvailable()) {
      return Promise.reject(new Error('Start the server with "npm start" and open http://localhost:3000 to play online rooms.'));
    }
    if (!reconnect) leaveOnline({ clearUrl: false });

    return new Promise((resolve, reject) => {
      let settled = false;
      const ws = new WebSocket(wsUrl());
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          ws.close();
          reject(new Error('Timed out connecting to the server.'));
        }
      }, 6000);

      ws.addEventListener('open', () => {
        ws.send(JSON.stringify(initialPayload));
      });

      ws.addEventListener('message', (event) => {
        let msg;
        try { msg = JSON.parse(event.data); } catch { return; }

        if (msg.type === 'joined') {
          if (settled || (reconnect && online !== reconnect)) {
            ws.close();
            return;
          }
          clearTimeout(timeout);
          storageSet(`bored-games:room:${msg.code}`, msg.token);
          setRoomParam(msg.code);
          online = { ws, code: msg.code, seat: msg.seat, token: msg.token, room: msg.room, manualClose: false, reconnectTimer: null };
          syncOnlineState(msg.room);
          notice.textContent = '';
          const defaultName = names[game];
          title.textContent = msg.room.name && msg.room.name !== defaultName
            ? `${defaultName} · ${msg.room.name}`
            : defaultName;
          help.textContent = instructions[game];
          render();
          openGameSurface();
          if (!settled) {
            settled = true;
            resolve(msg);
          }
          return;
        }

        if (msg.type === 'state' && online && online.ws === ws) {
          online.room = msg.room;
          syncOnlineState(msg.room);
          notice.textContent = '';
          render();
          return;
        }

        if (msg.type === 'error') {
          if (!settled) {
            clearTimeout(timeout);
            settled = true;
            ws.close();
            reject(new Error(msg.message || 'Could not join room.'));
          } else if (online && online.ws === ws) {
            roomNotice(msg.message || 'Something went wrong.');
          }
        }
      });

      ws.addEventListener('error', () => {
        if (!settled) {
          clearTimeout(timeout);
          settled = true;
          reject(new Error('Could not reach the multiplayer server.'));
        }
      });

      ws.addEventListener('close', () => {
        clearTimeout(timeout);
        if (!settled) {
          settled = true;
          reject(new Error('Connection closed before joining the room.'));
          return;
        }
        if (online && online.ws === ws && !online.manualClose && (dialog.open || canvasStage.open)) {
          const session = online;
          session.connection = 'reconnecting';
          roomNotice('Connection lost — reconnecting…');
          if (canvasStage.open) render();
          session.reconnectTimer = setTimeout(() => reconnectRoom(session), 1500);
        }
      });
    });
  }

  function createRoom({ game: gameKey = 'four', maxPlayers = 2, name, playerName } = {}) {
    return connectRoom({ type: 'create', game: gameKey, maxPlayers, name, playerName });
  }

  function joinRoom({ code, playerName } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const token = storageGet(`bored-games:room:${cleanCode}`) || undefined;
    return connectRoom({ type: 'join', code: cleanCode, token, playerName });
  }

  globalThis.BoardGameMultiplayer = { isAvailable, createRoom, joinRoom };

  document.querySelector('#game-grid').addEventListener('click', (event) => {
    const launch = event.target.closest('[data-game]');
    if (!launch) return;
    game = Number(launch.dataset.game);
    players = 2;
    start();
    openGameSurface();
  });

  function syncSoundButton() {
    if (!soundBtn || !globalThis.GameSfx) return;
    const muted = GameSfx.isMuted();
    soundBtn.textContent = muted ? '🔇 Muted' : '🔊 Sound';
    soundBtn.setAttribute('aria-pressed', String(!muted));
  }

  soundBtn?.addEventListener('click', () => {
    globalThis.GameSfx?.toggleMute();
    syncSoundButton();
  });

  syncSoundButton();

  function syncFullscreenButton() {
    if (!fullscreenBtn) return;
    const active = Boolean(document.fullscreenElement) || dialog.classList.contains('is-fullscreen');
    if (!document.fullscreenElement && dialog.dataset.nativeFs === 'true') {
      dialog.dataset.nativeFs = 'false';
      dialog.classList.remove('is-fullscreen');
    }
    const isNowActive = Boolean(document.fullscreenElement) || dialog.classList.contains('is-fullscreen');
    fullscreenBtn.textContent = isNowActive ? '✕ Exit fullscreen' : '⛶ Fullscreen';
    fullscreenBtn.setAttribute('aria-pressed', String(isNowActive));
    document.documentElement.classList.toggle('bg-fs-lock', isNowActive || canvasStage.open);
  }

  fullscreenBtn?.addEventListener('click', async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      dialog.dataset.nativeFs = 'false';
      dialog.classList.remove('is-fullscreen');
      syncFullscreenButton();
      return;
    }
    if (dialog.classList.contains('is-fullscreen')) {
      dialog.classList.remove('is-fullscreen');
      syncFullscreenButton();
      return;
    }
    dialog.classList.add('is-fullscreen');
    const target = document.documentElement;
    if (typeof target.requestFullscreen === 'function') {
      try {
        await target.requestFullscreen();
        dialog.dataset.nativeFs = 'true';
      } catch {
        dialog.dataset.nativeFs = 'false';
      }
    }
    syncFullscreenButton();
  });

  document.addEventListener('fullscreenchange', syncFullscreenButton);

  dialog.addEventListener('close', () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    dialog.dataset.nativeFs = 'false';
    dialog.classList.remove('is-fullscreen');
    syncFullscreenButton();
    TycoonUI.resetUiState();
    RummikubUI.resetUiState();
    leaveOnline();
  });

  banner.addEventListener('click', async (event) => {
    const copyButton = event.target.closest('[data-copy-link]');
    if (!copyButton || !online) return;
    const inviteUrl = `${location.origin}/?room=${online.code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      copyButton.textContent = 'Copied!';
      setTimeout(() => { if (copyButton.isConnected) copyButton.textContent = 'Copy invite link'; }, 1800);
    } catch {
      notice.textContent = `Invite link: ${inviteUrl}`;
    }
  });

  restart?.addEventListener('click', triggerRestart);

  area.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.promote) {
      const { from, to } = promotion;
      if (online) {
        sendOnline({ type: 'move', from, to, promotion: button.dataset.promote });
        promotion = null;
        selected = null;
        render();
        return;
      }
      state.move({ from, to, promotion: button.dataset.promote });
      promotion = null;
      selected = null;
      render();
      (area.querySelector(`[data-cell="${to}"]:not(:disabled)`) || restart)?.focus();
    } else if (button.dataset.cell !== undefined) {
      const { cell } = button.dataset;
      if (online && game === 2) {
        sendOnline({ type: 'move', col: Number(cell) });
        return;
      }
      if (game === 0) chessClick(cell);
      if (game === 1) checkersClick(cell);
      if (game === 2) dropFour(state, Number(cell));
      render();
      (area.querySelector('[data-promote]') || area.querySelector(`[data-cell="${cell}"]:not(:disabled)`) || area.querySelector('[data-cell]:not(:disabled)') || restart)?.focus();
    } else if (button.dataset.letter) {
      const input = area.querySelector('#word-input');
      if (input && !input.disabled && input.value.length < input.maxLength) input.value += button.dataset.letter;
      notice.textContent = '';
      input?.focus();
    } else if (button.dataset.tycoon) {
      TycoonUI.handleClick(button, gameContext());
    } else if (button.id === 'word-pass') submitWord(null);
  });

  area.addEventListener('submit', (event) => {
    if (event.target.id === 'tycoon-trade-form') {
      event.preventDefault();
      TycoonUI.handleTradeSubmit(event.target, gameContext());
      return;
    }
    if (event.target.id !== 'word-form') return;
    event.preventDefault();
    submitWord(area.querySelector('#word-input').value);
  });

  if (isAvailable()) {
    const roomParam = new URLSearchParams(location.search).get('room');
    if (roomParam && /^[A-Za-z0-9]{6}$/.test(roomParam.trim())) {
      const code = roomParam.trim().toUpperCase();
      const openJoinPrompt = (feedbackMessage = '') => {
        const roomDialog = document.querySelector('#room-dialog');
        const joinTrigger = document.querySelector('[data-room="join"]');
        if (joinTrigger && roomDialog) {
          joinTrigger.click();
          const codeInput = document.querySelector('#room-code');
          const nameInput = document.querySelector('#player-name');
          const desc = document.querySelector('#room-description');
          if (codeInput) codeInput.value = code;
          if (desc) desc.textContent = `You’re invited to room ${code}. Enter your name to join the table.`;
          if (feedbackMessage) document.querySelector('#room-feedback').textContent = feedbackMessage;
          nameInput?.focus();
        }
      };

      if (storageGet(`bored-games:room:${code}`)) {
        joinRoom({ code }).catch((error) => {
          setRoomParam(null);
          openJoinPrompt(error.message || 'Could not reconnect to that room.');
        });
      } else {
        openJoinPrompt();
      }
    }
  }
})();
