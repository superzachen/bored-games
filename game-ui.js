(() => {
  const { newCheckers, checkerMoves, moveChecker, newFour, dropFour, newWords, playWord } = BoardGameRules;
  const dialog = document.querySelector('#game-dialog');
  const title = document.querySelector('#play-title');
  const help = document.querySelector('#play-help');
  const banner = document.querySelector('#room-banner');
  const status = document.querySelector('#play-status');
  const notice = document.querySelector('#play-notice');
  const area = document.querySelector('#play-area');
  const restart = document.querySelector('#play-restart');
  const dictionary = new Set(WORD_TILES_DICTIONARY);
  const names = ['Chess', 'Checkers', 'Four in a Row', 'Word Tiles'];
  const instructions = [
    'Select a piece, then a highlighted square. White moves first.',
    'Red moves first. Captures are mandatory. Keep jumping with the same piece when possible.',
    'Choose a column to drop a disc. Get four in a line horizontally, vertically, or diagonally.',
    'Take turns making one word from the shared rack. Each letter is worth one point. Highest score after four rounds wins.',
  ];
  const pieces = { p: ['Pawn', '♟'], r: ['Rook', '♜'], n: ['Knight', '♞'], b: ['Bishop', '♝'], q: ['Queen', '♛'], k: ['King', '♚'] };
  let game, state, selected, promotion, players = 2;
  let online = null;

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

  function leaveOnline({ clearUrl = true } = {}) {
    if (!online) return;
    const session = online;
    online = null;
    session.manualClose = true;
    clearTimeout(session.reconnectTimer);
    if (session.ws.readyState === 1) {
      session.ws.send(JSON.stringify({ type: 'leave' }));
    }
    session.ws.close();
    banner.hidden = true;
    banner.innerHTML = '';
    restart.textContent = 'Restart';
    if (clearUrl) setRoomParam(null);
  }

  function start() {
    leaveOnline();
    selected = null;
    promotion = null;
    notice.textContent = '';
    state = [() => new Chess(), newCheckers, newFour, () => newWords(players)][game]();
    title.textContent = names[game];
    help.textContent = instructions[game];
    render();
  }

  function render() {
    [renderChess, renderCheckers, renderFour, renderWords][game]();
  }

  function renderChess() {
    const side = state.turn() === 'w' ? 'White' : 'Black';
    const otherSide = side === 'White' ? 'Black' : 'White';
    const result = state.isCheckmate() ? `${otherSide} wins by checkmate.`
      : state.isStalemate() ? 'Draw by stalemate.'
      : state.isInsufficientMaterial() ? 'Draw by insufficient material.'
      : state.isThreefoldRepetition() ? 'Draw by threefold repetition.'
      : state.isDrawByFiftyMoves() ? 'Draw by the fifty-move rule.' : '';
    status.textContent = result || (promotion ? `${side}: choose a promotion piece.` : `${side} to move${state.isCheck() ? ' · Check!' : ''}`);
    const moves = result || !selected ? [] : state.moves({ square: selected, verbose: true });
    const last = state.history({ verbose: true }).at(-1);
    const squares = state.board().flatMap((row, r) => row.map((piece, c) => {
      const cell = `${'abcdefgh'[c]}${8 - r}`;
      const label = piece ? `${cell}, ${piece.color === 'w' ? 'White' : 'Black'} ${pieces[piece.type][0]}` : `${cell}, empty`;
      const marker = piece ? `<span class="chess-piece chess-${piece.color}" aria-hidden="true">${pieces[piece.type][1]}</span>` : '';
      return square({ cell, label, marker, r, c, active: selected === cell, target: moves.some((move) => move.to === cell), last: last?.from === cell || last?.to === cell, disabled: Boolean(result || promotion) });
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
    if (move?.promotion) promotion = { from, to: cell };
    else if (move) {
      state.move({ from, to: cell });
      selected = null;
    } else selected = piece?.color === state.turn() && from !== cell ? cell : null;
  }

  const checkerSide = (side) => side === 1 ? 'Red' : 'Black';
  function renderCheckers() {
    const moves = checkerMoves(state);
    selected = state.forced ?? selected;
    const side = checkerSide(state.turn);
    status.textContent = state.winner ? `${checkerSide(state.winner)} wins.` : state.draw ? 'Draw after 80 moves without a capture or a man moving.'
      : state.forced !== null ? `${side} must continue the jump.` : `${side} to move${moves.some((move) => move.capture !== undefined) ? ' · Capture required' : ''}`;
    const squares = state.board.map((piece, cell) => {
      const r = Math.floor(cell / 8), c = cell % 8;
      const label = `${'abcdefgh'[c]}${8 - r}, ${piece ? `${checkerSide(Math.sign(piece))} ${Math.abs(piece) === 2 ? 'king' : 'checker'}` : 'empty'}`;
      const marker = piece ? `<span class="checker checker-${piece > 0 ? 'red' : 'black'}" aria-hidden="true">${Math.abs(piece) === 2 ? '♛' : ''}</span>` : '';
      return square({ cell, label, marker, r, c, active: selected === cell, target: moves.some((move) => move.from === selected && move.to === cell), disabled: (r + c) % 2 === 0 || Boolean(state.winner || state.draw) });
    }).join('');
    area.innerHTML = `<div class="square-board">${squares}</div>`;
  }

  function checkersClick(cell) {
    const to = Number(cell);
    if (selected !== null && moveChecker(state, selected, to)) selected = state.forced;
    else if (state.forced === null) selected = selected !== to && checkerMoves(state).some((move) => move.from === to) ? to : null;
  }

  const discSide = (side) => side === 1 ? 'Gold' : 'Coral';
  function renderRoomBanner() {
    if (!online) {
      banner.hidden = true;
      banner.innerHTML = '';
      return;
    }
    const { code, seat, room } = online;
    const pills = [1, 2].map((num) => {
      const player = room.players[num - 1];
      const isTurn = room.ready && !state.winner && !state.draw && state.turn === num;
      const label = player
        ? `${escapeHtml(player.name)}${num === seat ? ' (you)' : ''}${player.connected ? '' : ' · offline'}`
        : 'Waiting for friend…';
      return `<span class="room-player${isTurn ? ' active' : ''}"><span class="room-dot room-dot-${num}${player?.connected ? '' : ' room-dot-off'}" aria-hidden="true"></span>${discSide(num)}: ${label}</span>`;
    }).join('');
    banner.hidden = false;
    banner.innerHTML = `
      <div class="room-banner-top">
        <span class="room-code-pill">Room <code>${escapeHtml(code)}</code></span>
        <button type="button" class="button button-outline" data-copy-link>Copy invite link</button>
      </div>
      <div class="room-players">${pills}</div>`;
  }

  function renderFour() {
    renderRoomBanner();
    let canPlay = true;
    if (online) {
      const { seat, room } = online;
      const opponent = room.players[seat === 1 ? 1 : 0];
      canPlay = Boolean(room.ready && !state.winner && !state.draw && state.turn === seat);
      restart.textContent = state.winner || state.draw ? 'Rematch' : 'Restart';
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
      restart.textContent = 'Restart';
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
    const winners = state.scores.flatMap((score, player) => score === high ? [`Player ${player + 1}`] : []);
    status.textContent = state.over ? (winners.length === 1 ? `${winners[0]} wins with ${high} points!` : `Tie at ${high} points: ${winners.join(', ')}.`) : `Round ${state.round + 1} of ${state.racks.length} · Player ${state.turn + 1}’s turn`;
    const scores = `<ul class="word-scores" aria-label="Scores">${state.scores.map((score, i) => `<li>Player ${i + 1}: <strong>${score}</strong></li>`).join('')}</ul>`;
    const options = `<label class="player-option" for="word-players">Players in a new match <select id="word-players">${[2, 3, 4].map((count) => `<option${count === players ? ' selected' : ''}>${count}</option>`).join('')}</select></label>`;
    const controls = state.over ? '' : `<div class="word-rack" aria-label="Letter rack">${[...state.racks[state.round]].map((letter, i) => `<button class="word-tile" type="button" data-letter="${letter}" aria-label="Add ${letter.toUpperCase()}, tile ${i + 1}">${letter.toUpperCase()}</button>`).join('')}</div>
      <form id="word-form"><label for="word-input">Your word</label><input id="word-input" name="word" maxlength="7" autocomplete="off" autocapitalize="none" spellcheck="false"><button class="button button-primary" type="submit">Play word</button><button class="button button-outline" type="button" id="word-pass">Pass</button></form>`;
    const entries = state.history.filter((entry) => state.over || entry.round === state.round);
    const history = entries.length ? `<ul class="word-history" aria-label="${state.over ? 'Match history' : 'Words played this round'}">${entries.map((entry) => `<li>${state.over ? `Round ${entry.round + 1} · ` : ''}Player ${entry.player + 1}: ${entry.word ? `${entry.word} (+${entry.points})` : 'passed'}</li>`).join('')}</ul>` : '';
    area.innerHTML = `${options}${scores}${controls}${history}`;
  }

  function submitWord(word) {
    const error = playWord(state, word, dictionary);
    notice.textContent = error || '';
    if (!error) render();
    (area.querySelector('#word-input') || restart).focus();
  }

  function connectRoom(initialPayload) {
    if (!isAvailable()) {
      return Promise.reject(new Error('Start the server with "npm start" and open http://localhost:3000 to play online rooms.'));
    }
    leaveOnline({ clearUrl: false });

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
          clearTimeout(timeout);
          storageSet(`bored-games:room:${msg.code}`, msg.token);
          setRoomParam(msg.code);
          online = { ws, code: msg.code, seat: msg.seat, token: msg.token, room: msg.room, manualClose: false, reconnectTimer: null };
          game = 2;
          state = msg.room.state;
          notice.textContent = '';
          title.textContent = msg.room.name && msg.room.name !== 'Four in a Row'
            ? `Four in a Row · ${msg.room.name}`
            : 'Four in a Row';
          help.textContent = instructions[2];
          render();
          if (!dialog.open) dialog.showModal();
          if (!settled) {
            settled = true;
            resolve(msg);
          }
          return;
        }

        if (msg.type === 'state' && online && online.ws === ws) {
          online.room = msg.room;
          state = msg.room.state;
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
            notice.textContent = msg.message || 'Something went wrong.';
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
        if (online && online.ws === ws && !online.manualClose && dialog.open) {
          const { code, token } = online;
          notice.textContent = 'Connection lost — reconnecting…';
          online.reconnectTimer = setTimeout(() => {
            if (!dialog.open || !online || online.manualClose) return;
            connectRoom({ type: 'join', code, token }).catch(() => {
              if (dialog.open) notice.textContent = 'Could not reconnect to the room.';
            });
          }, 1500);
        }
      });
    });
  }

  function createRoom({ name, playerName } = {}) {
    return connectRoom({ type: 'create', game: 'four', name, playerName });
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
    dialog.showModal();
  });

  dialog.addEventListener('close', () => {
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

  restart.addEventListener('click', () => {
    if (online) {
      if (online.ws.readyState === 1) online.ws.send(JSON.stringify({ type: 'restart' }));
      return;
    }
    if (game === 3) players = Number(area.querySelector('#word-players').value);
    start();
  });

  area.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.promote) {
      const to = promotion.to;
      state.move({ ...promotion, promotion: button.dataset.promote });
      promotion = null;
      selected = null;
      render();
      (area.querySelector(`[data-cell="${to}"]:not(:disabled)`) || restart).focus();
    } else if (button.dataset.cell !== undefined) {
      const { cell } = button.dataset;
      if (online && game === 2) {
        if (online.ws.readyState === 1) {
          online.ws.send(JSON.stringify({ type: 'move', col: Number(cell) }));
        }
        return;
      }
      if (game === 0) chessClick(cell);
      if (game === 1) checkersClick(cell);
      if (game === 2) dropFour(state, Number(cell));
      render();
      (area.querySelector('[data-promote]') || area.querySelector(`[data-cell="${cell}"]:not(:disabled)`) || area.querySelector('[data-cell]:not(:disabled)') || restart).focus();
    } else if (button.dataset.letter) {
      const input = area.querySelector('#word-input');
      if (input.value.length < input.maxLength) input.value += button.dataset.letter;
      notice.textContent = '';
      input.focus();
    } else if (button.id === 'word-pass') submitWord(null);
  });

  area.addEventListener('submit', (event) => {
    if (event.target.id !== 'word-form') return;
    event.preventDefault();
    submitWord(area.querySelector('#word-input').value);
  });

  if (isAvailable()) {
    const roomParam = new URLSearchParams(location.search).get('room');
    if (roomParam && /^[A-Za-z0-9]{6}$/.test(roomParam.trim())) {
      joinRoom({ code: roomParam.trim().toUpperCase() }).catch((error) => {
        setRoomParam(null);
        const roomDialog = document.querySelector('#room-dialog');
        const joinTrigger = document.querySelector('[data-room="join"]');
        if (joinTrigger && roomDialog) {
          joinTrigger.click();
          const codeInput = document.querySelector('#room-code');
          if (codeInput) codeInput.value = roomParam.trim().toUpperCase();
          document.querySelector('#room-feedback').textContent = error.message || 'Could not join that room.';
        }
      });
    }
  }
})();
