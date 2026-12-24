(() => {
  const { newCheckers, newFour, newWords, playWord } = BoardGameRules;
  const { newTycoon } = TycoonRules;
  const { newRummikub } = RummikubRules;
  const { newTrekking } = TrekkingRules;
  const { newNamiji } = NamijiRules;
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
  const trekkingStage = document.querySelector('#trekking-stage');
  const namijiStage = document.querySelector('#namiji-stage');
  const dictionary = new Set(WORD_TILES_DICTIONARY);
  const gameKeys = ['chess', 'checkers', 'four', 'words', 'tycoon', 'rummikub', 'trekking', 'namiji'];
  const names = ['Chess', 'Checkers', 'Four in a Row', 'Word Tiles', 'City Tycoon', 'Rummikub', 'Trekking the World', 'Namiji'];
  const instructions = [
    'Select a piece, then a highlighted square. White moves first.',
    'Red moves first. Captures are mandatory. Keep jumping with the same piece when possible.',
    'Choose a column to drop a disc. Get four in a line horizontally, vertically, or diagonally.',
    'Take turns making one word from the shared rack. Each letter is worth one point. Highest score after four rounds wins.',
    'Roll dice, buy properties, complete color sets to build houses, and be the last player standing.',
    'Form runs (same color, consecutive numbers) and groups (same number, distinct colors) of 3+ tiles. Open with 30+ points, then rearrange the table and clear your rack first.',
    'Fly, move, and choose a Tour, Journey, or two Trek cards.',
    'Sail the furthest-back boat forward to fish your 3×4 rack, admire panoramas, haul crustacean traps, draw Sacred Rocks, and draft Dock Upgrades.',
  ];
  let game, state, boardView, players = 2;
  let online = null;
  let onlineChessMeta = { last: null, threefold: false };
  let matchRecorded = false;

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

  function resetCanvas() {
    boardView?.destroy();
    boardView = null;
    RummikubUI.resetUiState();
  }

  function start() {
    leaveOnline();
    resetCanvas();
    matchRecorded = false;
    notice.textContent = '';
    state = [
      () => new Chess(),
      newCheckers,
      newFour,
      () => newWords(players),
      () => newTycoon(players, { phase: 'lobby' }),
      () => newRummikub(players),
      () => newTrekking(players),
      () => newNamiji(players),
    ][game]();
    title.textContent = names[game];
    help.textContent = instructions[game];
    render();
  }

  function syncOnlineState(room) {
    game = Math.max(0, gameKeys.indexOf(room.game));
    if (room.game === 'chess') {
      state = new Chess(room.state.fen);
      onlineChessMeta = { last: room.state.last || null, threefold: Boolean(room.state.threefold) };
    } else {
      state = room.state;
      onlineChessMeta = { last: null, threefold: false };
    }
  }

  function seatDisplayName(seat) {
    if (!online) {
      if (seat === 1) {
        const saved = globalThis.GameProfile?.load().name;
        if (saved) return saved;
      }
      return `Player ${seat}`;
    }
    const entry = online.room.players[seat - 1];
    return entry?.name || `Player ${seat}`;
  }

  function evaluateMatchResult() {
    if (!state) return null;
    const mySeat = online ? online.seat : 1;
    const myIndex = mySeat - 1;
    const seatCount = online ? online.room.players.length : (game <= 2 ? 2 : players);
    const playerNames = Array.from({ length: seatCount }, (_, i) => seatDisplayName(i + 1));
    const opponents = online
      ? online.room.players.filter((p, i) => p && i !== myIndex).map((p) => p.name)
      : [];

    if (game === 0) {
      const threefold = online ? onlineChessMeta.threefold : state.isThreefoldRepetition();
      if (state.isCheckmate()) {
        const winnerSeat = state.turn() === 'w' ? 2 : 1;
        return {
          outcome: winnerSeat === mySeat ? 'win' : 'loss',
          summary: `${seatDisplayName(winnerSeat)} won by checkmate`,
          players: playerNames, opponents,
        };
      }
      if (state.isStalemate() || state.isInsufficientMaterial() || threefold || state.isDrawByFiftyMoves()) {
        const reason = state.isStalemate() ? 'Stalemate'
          : state.isInsufficientMaterial() ? 'Insufficient material'
          : threefold ? 'Threefold repetition' : 'Fifty-move rule';
        return { outcome: 'draw', summary: `Draw · ${reason}`, players: playerNames, opponents };
      }
      return null;
    }

    if (game === 1) {
      if (!state.winner && !state.draw) return null;
      if (state.draw) return { outcome: 'draw', summary: 'Draw · 80 quiet moves', players: playerNames, opponents };
      const winnerSeat = state.winner === 1 ? 1 : 2;
      return {
        outcome: winnerSeat === mySeat ? 'win' : 'loss',
        summary: `${seatDisplayName(winnerSeat)} won`,
        players: playerNames, opponents,
      };
    }

    if (game === 2) {
      if (!state.winner && !state.draw) return null;
      if (state.draw) return { outcome: 'draw', summary: 'Draw · Full board', players: playerNames, opponents };
      return {
        outcome: state.winner === mySeat ? 'win' : 'loss',
        summary: `${seatDisplayName(state.winner)} connected four`,
        players: playerNames, opponents,
      };
    }

    if (game === 3) {
      if (!state.over) return null;
      const high = Math.max(...state.scores);
      const winners = state.scores.flatMap((score, idx) => (score === high ? [idx + 1] : []));
      const myScore = state.scores[myIndex] ?? 0;
      const outcome = winners.includes(mySeat) ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
      return {
        outcome,
        summary: winners.length > 1 ? `Tie at ${high} pts` : `${myScore} pts (high ${high})`,
        players: playerNames, opponents,
      };
    }

    if (game === 4) {
      if (state.winner === null) return null;
      const winnerSeat = state.winner + 1;
      const cash = state.players[state.winner]?.cash ?? 0;
      return {
        outcome: winnerSeat === mySeat ? 'win' : 'loss',
        summary: `${seatDisplayName(winnerSeat)} won ($${cash})`,
        players: playerNames, opponents,
      };
    }

    if (game === 6) {
      if (!state.over) return null;
      const outcome = state.winners.includes(myIndex) ? (state.winners.length > 1 ? 'draw' : 'win') : 'loss';
      return { outcome, summary: `${state.scores[myIndex].total} VP`, players: playerNames, opponents };
    }

    if (game === 7) {
      if (!state.over || !state.scores) return null;
      const outcome = state.winners.includes(myIndex) ? (state.winners.length > 1 ? 'draw' : 'win') : 'loss';
      return { outcome, summary: `${state.scores[myIndex].total} VP`, players: playerNames, opponents };
    }

    if (game === 5) {
      if (!state.over) return null;
      const winners = state.winners || [];
      const outcome = winners.includes(myIndex) ? (winners.length > 1 ? 'draw' : 'win') : 'loss';
      const myScore = state.scores?.[myIndex];
      const scoreText = typeof myScore === 'number' ? `${myScore >= 0 ? '+' : ''}${myScore} pts` : '';
      return {
        outcome,
        summary: scoreText || (outcome === 'win' ? 'Cleared rack' : 'Match finished'),
        players: playerNames, opponents,
      };
    }

    return null;
  }

  function checkAndRecordMatch() {
    const profileApi = globalThis.GameProfile;
    if (!profileApi) return;
    const result = evaluateMatchResult();
    if (!result) {
      matchRecorded = false;
      return;
    }
    if (matchRecorded) return;
    matchRecorded = true;
    profileApi.recordMatch({
      game: gameKeys[game],
      mode: online ? 'online' : 'local',
      ...result,
    });
  }

  function renderWordRoomBanner() {
    if (!online) {
      banner.hidden = true;
      banner.innerHTML = '';
      return;
    }
    const { code, seat, room } = online;
    const activeSeat = room.ready && !state.over ? state.turn + 1 : null;
    const pills = room.players.map((player, index) => {
      const num = index + 1;
      const isTurn = activeSeat === num;
      const label = player
        ? `${escapeHtml(player.name)}${num === seat ? ' (you)' : ''}${player.connected ? '' : ' · offline'}`
        : 'Waiting for friend…';
      return `<span class="room-player${isTurn ? ' active' : ''}"><span class="room-dot room-dot-words-${num}${player?.connected ? '' : ' room-dot-off'}" aria-hidden="true"></span>P${num}: ${label}</span>`;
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
    checkAndRecordMatch();
    if (game === 3) {
      renderWordRoomBanner();
      renderWords();
      return;
    }
    const ctx = {
      state, online, notice, players, seatDisplayName, sendOnline,
      title: names[game], canvas: gameCanvas, chessMeta: onlineChessMeta,
      rerender: render, restartGame: triggerRestart,
      exitGame: () => canvasStage.close(),
      retry: () => reconnectRoom(online),
      toggleFullscreen: toggleCanvasFullscreen,
      changePlayers: (n) => { players = n; start(); },
    };
    if (game === 6) {
      boardView ??= TrekkingUI.mount(trekkingStage);
      boardView.update(ctx);
      return;
    }
    if (game === 7) {
      boardView ??= NamijiUI.mount(namijiStage);
      boardView.update(ctx);
      return;
    }
    if (game === 5) return RummikubUI.render(ctx);
    boardView ??= BoardCanvas.mount(gameCanvas, game === 4 ? TycoonUI.create() : ClassicCanvas.create(gameKeys[game]));
    boardView.update(ctx);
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
    start();
  }

  canvasStage.addEventListener('close', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    document.documentElement.classList.remove('bg-fs-lock');
    resetCanvas();
    leaveOnline();
    syncSoundButton();
    window.dispatchEvent(new CustomEvent('bored-games:surface-closed'));
  });

  function openGameSurface() {
    if (game !== 3) {
      canvasStage.setAttribute('aria-label', names[game]);
      gameCanvas.setAttribute('aria-label', names[game] + ' board');
      gameCanvas.hidden = game === 6 || game === 7;
      trekkingStage.hidden = game !== 6;
      namijiStage.hidden = game !== 7;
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

  function roomNotice(message) {
    notice.textContent = message;
    if (canvasStage.open) {
      if (boardView) boardView.request();
      else RummikubUI.repaint();
    }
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

  function rememberActiveRoom(code, seat, token, room) {
    if (!room || !globalThis.GameProfile?.saveActiveRoom) return;
    GameProfile.saveActiveRoom({
      code,
      token,
      game: room.game,
      roomName: room.name,
      seat,
      players: (room.players || []).filter(Boolean).map((p) => p.name),
      maxPlayers: room.maxPlayers || room.players?.length || 2,
      ready: Boolean(room.ready),
    });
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
          rememberActiveRoom(msg.code, msg.seat, msg.token, msg.room);
          setRoomParam(msg.code);
          online = { ws, code: msg.code, seat: msg.seat, token: msg.token, room: msg.room, manualClose: false, reconnectTimer: null };
          if (!reconnect) resetCanvas();
          syncOnlineState(msg.room);
          if (!reconnect) matchRecorded = Boolean(evaluateMatchResult());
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
          rememberActiveRoom(online.code, online.seat, online.token, msg.room);
          syncOnlineState(msg.room);
          notice.textContent = '';
          render();
          return;
        }

        if (msg.type === 'error') {
          if (msg.code === 'NOT_FOUND' && initialPayload.code) {
            globalThis.GameProfile?.removeActiveRoom(initialPayload.code);
          }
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

  function joinRoom({ code, playerName, token } = {}) {
    const cleanCode = String(code || '').trim().toUpperCase();
    const resolvedToken = token || storageGet(`bored-games:room:${cleanCode}`) || globalThis.GameProfile?.getRoomToken(cleanCode) || undefined;
    return connectRoom({ type: 'join', code: cleanCode, token: resolvedToken, playerName });
  }

  globalThis.BoardGameMultiplayer = { isAvailable, createRoom, joinRoom };

  document.querySelector('#game-grid').addEventListener('click', (event) => {
    const launch = event.target.closest('[data-game]');
    if (!launch) return;
    game = Number(launch.dataset.game);
    const preferred = globalThis.GameProfile?.load().preferredPlayers || 2;
    players = game >= 3 ? preferred : 2;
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
    resetCanvas();
    leaveOnline();
    window.dispatchEvent(new CustomEvent('bored-games:surface-closed'));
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
    if (button.dataset.letter) {
      const input = area.querySelector('#word-input');
      if (input && !input.disabled && input.value.length < input.maxLength) input.value += button.dataset.letter;
      notice.textContent = '';
      input?.focus();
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
      const code = roomParam.trim().toUpperCase();
      const openJoinPrompt = (feedbackMessage = '') => {
        const roomDialog = document.querySelector('#room-dialog');
        const joinTrigger = document.querySelector('[data-room="join"]');
        if (joinTrigger && roomDialog) {
          joinTrigger.click();
          const codeInput = document.querySelector('#room-code');
          const nameInput = document.querySelector('#player-name');
          const desc = document.querySelector('#room-description');
          const savedName = globalThis.GameProfile?.load().name || '';
          if (codeInput) codeInput.value = code;
          if (desc) {
            desc.textContent = savedName
              ? `You’re invited to room ${code}. Ready to join as ${savedName}, or edit your name below.`
              : `You’re invited to room ${code}. Enter your name to join the table.`;
          }
          if (feedbackMessage) document.querySelector('#room-feedback').textContent = feedbackMessage;
          (savedName ? document.querySelector('#room-submit') : nameInput)?.focus();
        }
      };

      if (storageGet(`bored-games:room:${code}`) || globalThis.GameProfile?.getRoomToken(code)) {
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
