(() => {
  const {
    TYCOON_TOKENS,
    TYCOON_BOARD,
    tycoonHasMonopoly,
    tycoonRent,
    startTokenSelect,
    pickToken,
    finalizeTokens,
    tycoonAction,
  } = TycoonRules;

  const TOKEN_MAP = new Map(TYCOON_TOKENS.map((t) => [t.id, t]));
  const tokenIcon = (id, fallbackNum) => TOKEN_MAP.get(id)?.icon || String(fallbackNum);

  const CITY_ART = {
    Cairo: '🔺',
    Lima: '⛰️',
    Bangkok: '🛕',
    Athens: '🏛️',
    Lisbon: '🚋',
    Dublin: '☘️',
    Prague: '🏰',
    Madrid: '💃',
    Seoul: '🏯',
    Toronto: '🍁',
    Berlin: '🌉',
    Rome: '🏟️',
    Sydney: '⛵',
    Dubai: '🏙️',
    Paris: '🗼',
    Singapore: '🌴',
    Zurich: '🏔️',
    London: '🎡',
    'New York': '🗽',
    'Hong Kong': '🌃',
    Tokyo: '⛩️',
    Monaco: '🛥️',
  };

  // 11x11 perimeter coordinates [row, col] rotated 90° clockwise:
  // GO is bottom-left [11, 1], moving UP left edge -> Jail [1, 1] -> RIGHT top edge ->
  // Free Parking [1, 11] -> DOWN right edge -> Go to Jail [11, 11] -> LEFT bottom edge -> GO.
  const GRID_POS = [
    [11, 1], [10, 1], [9, 1], [8, 1], [7, 1], [6, 1], [5, 1], [4, 1], [3, 1], [2, 1], [1, 1],
    [1, 2], [1, 3], [1, 4], [1, 5], [1, 6], [1, 7], [1, 8], [1, 9], [1, 10], [1, 11],
    [2, 11], [3, 11], [4, 11], [5, 11], [6, 11], [7, 11], [8, 11], [9, 11], [10, 11], [11, 11],
    [11, 10], [11, 9], [11, 8], [11, 7], [11, 6], [11, 5], [11, 4], [11, 3], [11, 2],
  ];

  function spaceSide(idx) {
    if (idx === 0 || idx === 10 || idx === 20 || idx === 30) return 'corner';
    if (idx < 10) return 'left';
    if (idx < 20) return 'top';
    if (idx < 30) return 'right';
    return 'bottom';
  }

  function spaceWatermark(space) {
    if (space.type === 'prop') return CITY_ART[space.name] || '🏙️';
    if (space.type === 'go') return '🏁';
    if (space.type === 'jail') return '🔒';
    if (space.type === 'parking') return '🅿️';
    if (space.type === 'gotojail') return '🚨';
    if (space.type === 'chest') return '🎁';
    if (space.type === 'chance') return '❓';
    if (space.type === 'rail') return '✈️';
    if (space.type === 'tax') return '💸';
    if (space.type === 'util') return space.name.includes('Solar') ? '⚡' : '💧';
    return '';
  }

  const PIP_LAYOUTS = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };

  function dieHtml(value, rolling = false) {
    const pips = new Set(PIP_LAYOUTS[value] || [4]);
    const cells = Array.from({ length: 9 }, (_, i) => `<span class="die-pip${pips.has(i) ? ' on' : ''}"></span>`).join('');
    return `<div class="cine-die${rolling ? ' rolling' : ' landed'}" aria-hidden="true">${cells}</div>`;
  }

  let selectedSpace = null;
  let showTrade = false;
  let localPicker = 0;
  let lastSeenSeq = 0;
  let lastCountdownSec = null;
  let prevSnap = null;
  let countdownInterval = null;
  let animTimers = [];
  let animPosOverride = null; // { player, pos }
  let diceOverlay = null; // { d1, d2, rolling, doubles }

  function sfx(name, opts) {
    globalThis.GameSfx?.play(name, opts);
  }

  function takeSnapshot(state) {
    return {
      phase: state.phase,
      turn: state.turn,
      rollSeq: state.rollSeq,
      pot: state.pot,
      winner: state.winner,
      owners: [...state.owners],
      houses: [...state.houses],
      mortgaged: [...state.mortgaged],
      players: state.players.map((p) => ({
        cash: p.cash,
        pos: p.pos,
        jail: p.jail,
        bankrupt: p.bankrupt,
        token: p.token,
      })),
      trade: Boolean(state.trade),
      lastCardKey: state.lastCard ? `${state.lastCard.deck}:${state.lastCard.player}:${state.lastCard.text}` : null,
    };
  }

  function detectRollLandingSfx(prev, state) {
    if (!prev || !state.lastMove) return null;
    if (state.winner !== null && prev.winner === null) return { name: 'win' };
    if (state.players.some((p, i) => p.bankrupt && !prev.players[i]?.bankrupt)) return { name: 'bankrupt' };

    const moverId = state.lastMove.player;
    const prevMover = prev.players[moverId];
    const nowMover = state.players[moverId];
    if (prevMover && nowMover && !prevMover.jail && nowMover.jail) return { name: 'jail' };

    const cardKey = state.lastCard ? `${state.lastCard.deck}:${state.lastCard.player}:${state.lastCard.text}` : null;
    if (cardKey && cardKey !== prev.lastCardKey) {
      return { name: 'cardDraw', opts: { deck: state.lastCard.deck } };
    }
    if (prev.pot > 0 && state.pot === 0 && state.lastMove.to === 20) return { name: 'jackpot' };
    if (state.pot > prev.pot) return { name: 'tax' };
    if (prevMover?.jail && nowMover && !nowMover.jail && state.lastMove.to !== state.lastMove.from) {
      return { name: 'bailOut' };
    }
    const someoneGotPaid = state.players.some((p, i) => i !== moverId && prev.players[i] && p.cash > prev.players[i].cash);
    if (someoneGotPaid && prevMover && nowMover && nowMover.cash < prevMover.cash) {
      return { name: 'rentPay' };
    }
    return null;
  }

  function playImmediateSfx(prev, state) {
    if (!prev) return;
    if (prev.phase === 'tokens' && state.phase === 'roll') {
      sfx('gameStart');
      return;
    }
    if (state.phase === 'tokens' && state.players.some((p, i) => p.token && p.token !== prev.players[i]?.token)) {
      sfx('tokenPick');
      return;
    }
    if (state.winner !== null && prev.winner === null) {
      sfx('win');
      return;
    }
    if (state.players.some((p, i) => p.bankrupt && !prev.players[i]?.bankrupt)) {
      sfx('bankrupt');
      return;
    }
    if (!prev.trade && state.trade) {
      sfx('tradeOffer');
      return;
    }
    if (prev.trade && !state.trade) {
      const ownersChanged = state.owners.some((o, i) => o !== prev.owners[i]);
      const cashChanged = state.players.some((p, i) => prev.players[i] && p.cash !== prev.players[i].cash);
      sfx(ownersChanged || cashChanged ? 'tradeAccept' : 'tradeDecline');
      return;
    }
    if (state.owners.some((o, i) => o !== null && prev.owners[i] === null)) {
      sfx('buy');
      return;
    }
    const builtIdx = state.houses.findIndex((h, i) => h > prev.houses[i]);
    if (builtIdx !== -1) {
      sfx('build', { hotel: state.houses[builtIdx] === 5 });
      return;
    }
    if (state.mortgaged.some((m, i) => m && !prev.mortgaged[i])) {
      sfx('mortgage', { unmortgage: false });
      return;
    }
    if (state.mortgaged.some((m, i) => !m && prev.mortgaged[i])) {
      sfx('mortgage', { unmortgage: true });
      return;
    }
    if (state.players.some((p, i) => prev.players[i]?.jail > 0 && p.jail === 0)) {
      sfx('bailOut');
      return;
    }
    if ((prev.phase === 'manage' || prev.phase === 'buy') && state.phase === 'roll' && prev.turn !== state.turn) {
      sfx('turnEnd');
    }
  }

  function clearTimers() {
    for (const id of animTimers) clearTimeout(id);
    animTimers = [];
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
  }

  function resetUiState() {
    clearTimers();
    selectedSpace = null;
    showTrade = false;
    localPicker = 0;
    lastSeenSeq = 0;
    lastCountdownSec = null;
    prevSnap = null;
    animPosOverride = null;
    diceOverlay = null;
  }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function formatLog(entry, seatDisplayName) {
    return entry.replace(/Player (\d+)/g, (_, num) => seatDisplayName(Number(num)));
  }

  function patchDiceOverlay(area) {
    if (!diceOverlay) return;
    const pair = area.querySelector('.cine-dice-pair');
    const caption = area.querySelector('.cine-dice-caption');
    if (pair) pair.innerHTML = `${dieHtml(diceOverlay.d1, diceOverlay.rolling)}${dieHtml(diceOverlay.d2, diceOverlay.rolling)}`;
    if (caption) caption.textContent = diceOverlay.rolling ? 'Rolling…' : `Rolled ${diceOverlay.d1 + diceOverlay.d2}!`;
  }

  function triggerRollAnimation(state, area, rerender, landingSfx) {
    const move = state.lastMove;
    if (!move || move.seq <= lastSeenSeq) return;
    lastSeenSeq = move.seq;

    const [d1, d2] = move.dice;
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      sfx('diceLand', { doubles: d1 === d2 });
      if (landingSfx) {
        animTimers.push(setTimeout(() => sfx(landingSfx.name, landingSfx.opts), 180));
      }
      return;
    }

    for (const id of animTimers) clearTimeout(id);
    animTimers = [];

    animPosOverride = { player: move.player, pos: move.from };
    diceOverlay = { d1: ((d1 + 2) % 6) + 1, d2: ((d2 + 4) % 6) + 1, rolling: true, doubles: false };
    sfx('diceTick', { step: 0 });

    for (let step = 1; step <= 5; step++) {
      animTimers.push(setTimeout(() => {
        if (!diceOverlay) return;
        diceOverlay = { d1: ((d1 + step) % 6) + 1, d2: ((d2 + step * 2) % 6) + 1, rolling: true, doubles: false };
        sfx('diceTick', { step });
        patchDiceOverlay(area);
      }, step * 115));
    }

    animTimers.push(setTimeout(() => {
      if (!diceOverlay) return;
      diceOverlay = { d1, d2, rolling: false, doubles: d1 === d2 };
      sfx('diceLand', { doubles: d1 === d2 });
      patchDiceOverlay(area);
    }, 700));

    // Clear dice overlay, then hop slowly (220ms per space) so every step is clear!
    animTimers.push(setTimeout(() => {
      diceOverlay = null;
      const steps = move.to === move.from ? 0 : (move.to - move.from + TYCOON_BOARD.length) % TYCOON_BOARD.length;
      if (steps === 0 || steps > 15) {
        animPosOverride = null;
        if (landingSfx) sfx(landingSfx.name, landingSfx.opts);
        rerender();
        return;
      }
      rerender();
      for (let s = 1; s <= steps; s++) {
        animTimers.push(setTimeout(() => {
          const nextPos = (move.from + s) % TYCOON_BOARD.length;
          animPosOverride = s === steps ? null : { player: move.player, pos: nextPos };
          sfx('hop', { step: s });
          if (nextPos === 0) sfx('passGo');
          if (s === steps && landingSfx) {
            animTimers.push(setTimeout(() => sfx(landingSfx.name, landingSfx.opts), 110));
          }
          rerender();
        }, s * 220));
      }
    }, 1350));
  }

  function render(ctx) {
    const { state, online, area, status, rerender } = ctx;

    if (state.phase === 'tokens' && state.tokenDeadline) {
      if (!countdownInterval) {
        countdownInterval = setInterval(() => {
          if (state.phase !== 'tokens') {
            clearInterval(countdownInterval);
            countdownInterval = null;
            return;
          }
          const remainingMs = Math.max(0, (state.tokenDeadline || Date.now()) - Date.now());
          const secs = Math.ceil(remainingMs / 1000);
          if (secs > 0 && secs <= 5 && secs !== lastCountdownSec) {
            lastCountdownSec = secs;
            sfx('countdownTick', { urgent: secs <= 3 });
          }
          const numEl = area.querySelector('.token-timer-num');
          if (numEl) numEl.textContent = `${secs}s`;
          const allPicked = state.players.every((p) => Boolean(p.token));
          status.textContent = allPicked
            ? `Everyone picked! Starting in ${secs}s… (you can still switch)`
            : `Pick your token! ${secs}s remaining`;

          if (!online && remainingMs <= 0) {
            finalizeTokens(state);
            clearInterval(countdownInterval);
            countdownInterval = null;
            rerender();
          }
        }, 250);
      }
    } else if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
      lastCountdownSec = null;
    }

    if (prevSnap === null || state.rollSeq < lastSeenSeq) {
      lastSeenSeq = state.rollSeq;
      prevSnap = takeSnapshot(state);
    } else if (state.rollSeq > lastSeenSeq) {
      const landingSfx = detectRollLandingSfx(prevSnap, state);
      prevSnap = takeSnapshot(state);
      triggerRollAnimation(state, area, rerender, landingSfx);
    } else {
      playImmediateSfx(prevSnap, state);
      prevSnap = takeSnapshot(state);
    }

    if (state.phase === 'lobby') {
      renderLobby(ctx);
      return;
    }
    if (state.phase === 'tokens') {
      renderTokenSelect(ctx);
      return;
    }
    renderBoard(ctx);
  }

  function renderLobby({ online, area, status, restart, players }) {
    if (restart) restart.textContent = 'Restart';
    if (online) {
      const { seat, room } = online;
      const joinedPlayers = room.players.filter(Boolean);
      const isHost = seat === 1;
      const canStart = joinedPlayers.length >= 2;
      status.textContent = isHost
        ? (canStart ? `${joinedPlayers.length} players ready — click Start Game when everyone is in!` : 'Waiting for at least one friend to join…')
        : 'Waiting for the room host to start the game…';

      const roster = room.players.map((p, i) => `
        <div class="tycoon-lobby-slot${p ? ' joined' : ''}">
          <span class="room-dot room-dot-words-${i + 1}"></span>
          <strong>${p ? escapeHtml(p.name) : `Open Seat ${i + 1}`}</strong>
          <span>${p ? (i === 0 ? 'Host' : 'Ready') : 'Waiting…'}</span>
        </div>`).join('');

      const control = isHost
        ? `<button type="button" class="button button-primary tycoon-big-start" data-tycoon="hostStart" ${canStart ? '' : 'disabled'}>Start Game (${joinedPlayers.length} Players)</button>`
        : `<div class="tycoon-please-wait"><span class="wait-pulse"></span> Please wait — the host will start the match shortly…</div>`;

      area.innerHTML = `<div class="tycoon-lobby"><h3>City Tycoon Lobby</h3><p class="tycoon-lobby-sub">World Cities Edition · $1,500 starting cash · House Rules (no auctions)</p><div class="tycoon-lobby-grid">${roster}</div>${control}</div>`;
    } else {
      status.textContent = 'Choose how many players and press Start Game.';
      const options = `<label class="player-option" for="tycoon-players">Players <select id="tycoon-players">${[2, 3, 4].map((count) => `<option${count === players ? ' selected' : ''}>${count}</option>`).join('')}</select></label>`;
      area.innerHTML = `<div class="tycoon-lobby"><h3>City Tycoon · Pass &amp; Play</h3><p class="tycoon-lobby-sub">World Cities Edition · $1,500 starting cash · House Rules (no auctions)</p><div style="margin:12px 0">${options}</div><button type="button" class="button button-primary tycoon-big-start" data-tycoon="hostStart">Start Game</button></div>`;
    }
  }

  function renderTokenSelect({ state, online, area, status, restart, seatDisplayName }) {
    if (restart) restart.textContent = 'Restart';
    const remainingMs = Math.max(0, (state.tokenDeadline || Date.now()) - Date.now());
    const secs = Math.ceil(remainingMs / 1000);
    const activePicker = online ? online.seat - 1 : Math.min(localPicker, state.players.length - 1);
    const allPicked = state.players.every((p) => Boolean(p.token));

    status.textContent = allPicked
      ? `Everyone picked! Starting in ${secs}s… (you can still switch)`
      : `Pick your token! ${secs}s remaining`;

    const localTabs = online ? '' : `<div class="token-picker-tabs">${state.players.map((p, i) => (
      `<button type="button" class="button ${i === activePicker ? 'button-primary' : 'button-outline'}" data-tycoon="localPicker" data-player="${i}">${escapeHtml(seatDisplayName(i + 1))}${p.token ? ` ${tokenIcon(p.token, i + 1)}` : ''}</button>`
    )).join('')}</div>`;

    const playerStatus = state.players.map((p, i) => `
      <span class="room-player${p.token ? ' active' : ''}">
        <span class="room-dot room-dot-words-${i + 1}"></span>
        ${escapeHtml(seatDisplayName(i + 1))}: ${p.token ? `${tokenIcon(p.token, i + 1)} ${TOKEN_MAP.get(p.token)?.label}` : 'Choosing…'}
      </span>`).join('');

    const grid = TYCOON_TOKENS.map((t) => {
      const takenBy = state.players.find((p) => p.token === t.id);
      const isMine = takenBy && takenBy.id === activePicker;
      const isOther = takenBy && takenBy.id !== activePicker;
      return `<button type="button" class="token-card${isMine ? ' mine' : ''}${isOther ? ' taken' : ''}" data-tycoon="pickToken" data-token="${t.id}" ${isOther ? 'disabled' : ''}>
        <span class="token-emoji">${t.icon}</span>
        <span class="token-label">${t.label}</span>
        ${isMine ? '<span class="token-tag">Selected</span>' : isOther ? `<span class="token-tag">${escapeHtml(seatDisplayName(takenBy.id + 1))}</span>` : ''}
      </button>`;
    }).join('');

    area.innerHTML = `
      <div class="tycoon-tokens-screen">
        <div class="token-timer${allPicked ? ' urgent' : ''}">
          <span class="token-timer-num">${secs}s</span>
          <span>${allPicked ? 'All players ready — launching!' : 'Choose your board piece'}</span>
        </div>
        ${localTabs}
        <div class="room-players" style="justify-content:center">${playerStatus}</div>
        <div class="token-grid">${grid}</div>
      </div>`;
  }

  function renderBoard({ state, online, area, status, restart, seatDisplayName }) {
    const active = state.players[state.turn];
    const isOver = state.winner !== null;
    const myIndex = online ? online.seat - 1 : state.turn;
    const isAnimating = Boolean(diceOverlay || animPosOverride);
    const canPlay = online ? Boolean(online.room.ready && !isOver && state.turn === myIndex && !isAnimating) : Boolean(!isOver && !isAnimating);

    if (online) {
      if (restart) restart.textContent = isOver ? 'Rematch' : 'Restart';
      if (isOver) {
        status.textContent = state.winner === myIndex ? '🏆 You win City Tycoon!' : `${seatDisplayName(state.winner + 1)} wins City Tycoon!`;
      } else if (state.turn === myIndex) {
        status.textContent = state.phase === 'buy'
          ? `Your turn — buy ${TYCOON_BOARD[active.pos].name} or skip?`
          : state.phase === 'manage'
            ? 'Your turn — build, trade, mortgage, or end turn.'
            : (active.jail ? 'Your turn — pay $50 bail, use a pass, or roll for doubles.' : 'Your turn — roll the dice!');
      } else {
        status.textContent = `Waiting for ${seatDisplayName(state.turn + 1)}…`;
      }
    } else {
      if (restart) restart.textContent = 'Restart';
      status.textContent = isOver
        ? `🏆 ${seatDisplayName(state.winner + 1)} wins City Tycoon!`
        : `${seatDisplayName(state.turn + 1)}’s turn · ${state.phase === 'buy' ? 'Buy or skip' : state.phase === 'manage' ? 'Manage or end turn' : 'Roll dice'}`;
    }

    const spacesHtml = TYCOON_BOARD.map((space, idx) => {
      const [row, col] = GRID_POS[idx];
      const side = spaceSide(idx);
      const owner = state.owners[idx];
      const level = state.houses[idx];
      const isMortgaged = state.mortgaged[idx];
      const watermark = spaceWatermark(space);
      const steppingHere = animPosOverride && animPosOverride.pos === idx;

      const tokens = state.players
        .filter((p) => {
          if (p.bankrupt) return false;
          const pos = animPosOverride && animPosOverride.player === p.id ? animPosOverride.pos : p.pos;
          return pos === idx;
        })
        .map((p) => {
          const hopping = animPosOverride && animPosOverride.player === p.id ? ' tycoon-token-hop' : '';
          return `<span class="tycoon-token tycoon-token-${p.id + 1}${hopping}" title="${escapeHtml(seatDisplayName(p.id + 1))}">${tokenIcon(p.token, p.id + 1)}</span>`;
        })
        .join('');

      const bar = space.group ? `<span class="tycoon-bar tycoon-bar-${space.group}"></span>` : '';
      const ownerDot = owner !== null ? `<span class="tycoon-owner room-dot-words-${owner + 1}" title="Owned by ${escapeHtml(seatDisplayName(owner + 1))}"></span>` : '';
      const housesTag = level === 5 ? '<span class="tycoon-hotel" title="Hotel">🏨</span>' : level > 0 ? `<span class="tycoon-houses" title="${level} houses">${'🏠'.repeat(level)}</span>` : '';
      let subTag = '';
      if (space.price) {
        subTag = owner === null ? `<span class="tycoon-price">$${space.price}</span>` : (isMortgaged ? '<span class="tycoon-price">MORT</span>' : `<span class="tycoon-price">$${tycoonRent(state, idx)}</span>`);
      } else if (space.type === 'go') {
        subTag = '<span class="tycoon-price">+$200</span>';
      } else if (space.type === 'tax') {
        subTag = `<span class="tycoon-price">-$${space.amount}</span>`;
      } else if (space.type === 'parking' && state.pot > 0) {
        subTag = `<span class="tycoon-price pot-badge">$${state.pot}</span>`;
      }

      const isSelected = selectedSpace === idx ? ' selected-space' : '';
      const clickable = space.price ? `data-tycoon="inspect" data-space="${idx}"` : '';

      return `<button type="button" class="tycoon-space tycoon-side-${side} tycoon-type-${space.type}${isMortgaged ? ' is-mortgaged' : ''}${isSelected}${steppingHere ? ' stepping-here' : ''}" style="grid-row:${row};grid-column:${col}" ${clickable} title="${space.name}${space.price ? ` ($${space.price})` : ''}">
        ${bar}
        ${watermark ? `<span class="tycoon-bg-art" aria-hidden="true">${watermark}</span>` : ''}
        <div class="tycoon-space-body">
          <span class="tycoon-name">${space.name}</span>
          <span class="tycoon-sub">${ownerDot}${housesTag}${subTag}</span>
          <span class="tycoon-tokens">${tokens}</span>
        </div>
      </button>`;
    }).join('');

    // Top row of center: Community Chest deck + World Emblem + Chance deck
    const decksHtml = `
      <div class="tycoon-decks" aria-hidden="true">
        <div class="tycoon-deck deck-chest">
          <span class="deck-icon">🎁</span>
          <strong>Community Chest</strong>
        </div>
        <div class="tycoon-brand-center">
          <span class="tycoon-brand-title">CITY TYCOON</span>
          <span class="tycoon-brand-sub">WORLD CITIES EDITION${state.pot > 0 ? ` · 🅿️ POT $${state.pot}` : ''}</span>
        </div>
        <div class="tycoon-deck deck-chance">
          <span class="deck-icon">❓</span>
          <strong>Chance</strong>
        </div>
      </div>`;

    // Turn Spotlight + Action Controls
    let actionButtons = '';
    if (canPlay) {
      if (state.phase === 'roll') {
        if (active.jail) {
          actionButtons = `<button type="button" class="button button-primary" data-tycoon="roll">🎲 Roll for Doubles</button><button type="button" class="button button-outline" data-tycoon="bail" ${active.cash < 50 ? 'disabled' : ''}>Pay $50 Bail</button>${active.jailCards > 0 ? '<button type="button" class="button button-outline" data-tycoon="useJailCard">Use Free Pass</button>' : ''}`;
        } else {
          actionButtons = `<button type="button" class="button button-primary tycoon-roll-btn" data-tycoon="roll">🎲 Roll Dice</button>`;
        }
      } else if (state.phase === 'buy') {
        const space = TYCOON_BOARD[active.pos];
        actionButtons = `<button type="button" class="button button-primary" data-tycoon="buy" ${active.cash < space.price ? 'disabled' : ''}>Buy ${space.name} ($${space.price})</button><button type="button" class="button button-outline" data-tycoon="skip">Skip</button>`;
      } else if (state.phase === 'manage') {
        actionButtons = `<button type="button" class="button button-primary" data-tycoon="end">End Turn →</button><button type="button" class="button button-outline" data-tycoon="toggleTrade">🤝 Trade</button>`;
      }
    }

    const activeSpace = TYCOON_BOARD[active.pos];
    const diceBadge = state.dice
      ? `<span class="turn-dice-pill">🎲 ${state.dice[0]} + ${state.dice[1]} = ${state.dice[0] + state.dice[1]}</span>`
      : '<span class="turn-dice-pill">Start at GO ↑</span>';

    const turnStageHtml = `
      <div class="tycoon-turn-stage">
        <div class="turn-stage-info">
          <span class="turn-stage-avatar">${tokenIcon(active.token, active.id + 1)}</span>
          <div>
            <strong>${escapeHtml(seatDisplayName(active.id + 1))}’s Turn</strong>
            <p>On <span>${activeSpace.name}</span> · Cash <span>$${active.cash}</span></p>
          </div>
          ${diceBadge}
        </div>
        ${actionButtons ? `<div class="tycoon-actions">${actionButtons}</div>` : ''}
      </div>`;

    let middleCards = '';

    if (state.lastCard) {
      const isChest = state.lastCard.deck === 'chest';
      middleCards += `<div class="tycoon-drawn-card ${isChest ? 'drawn-chest' : 'drawn-chance'}">
        <span class="drawn-icon">${isChest ? '🎁' : '❓'}</span>
        <div><strong>${isChest ? 'Community Chest' : 'Chance'}</strong> · ${escapeHtml(seatDisplayName(state.lastCard.player + 1))}<p>${escapeHtml(state.lastCard.text)}</p></div>
      </div>`;
    }

    if (state.trade && (state.trade.to === myIndex || (!online && state.trade))) {
      const t = state.trade;
      const offerList = [t.offerCash ? `$${t.offerCash}` : '', ...t.offerProps.map((i) => TYCOON_BOARD[i].name)].filter(Boolean).join(', ') || 'nothing';
      const reqList = [t.requestCash ? `$${t.requestCash}` : '', ...t.requestProps.map((i) => TYCOON_BOARD[i].name)].filter(Boolean).join(', ') || 'nothing';
      middleCards += `<div class="tycoon-trade-banner"><strong>Trade Offer from ${escapeHtml(seatDisplayName(t.from + 1))} → ${escapeHtml(seatDisplayName(t.to + 1))}</strong><p>Offers: ${escapeHtml(offerList)} · Wants: ${escapeHtml(reqList)}</p><div class="tycoon-actions"><button type="button" class="button button-primary" data-tycoon="tradeAccept">Accept</button><button type="button" class="button button-outline" data-tycoon="tradeDecline">Decline</button></div></div>`;
    }

    if (selectedSpace !== null && TYCOON_BOARD[selectedSpace]?.price) {
      const sp = TYCOON_BOARD[selectedSpace];
      const owner = state.owners[selectedSpace];
      const level = state.houses[selectedSpace];
      const isMine = canPlay && owner === active.id && (state.phase === 'manage' || state.phase === 'roll');
      const canBuild = isMine && sp.type === 'prop' && tycoonHasMonopoly(state, active.id, sp.group) && level < 5;
      const rentInfo = sp.type === 'prop'
        ? `Rent: $${sp.rents[0]} · 1H $${sp.rents[1]} · 2H $${sp.rents[2]} · 3H $${sp.rents[3]} · 4H $${sp.rents[4]} · Hotel $${sp.rents[5]} (Build: $${sp.houseCost})`
        : sp.type === 'rail'
          ? 'Transit Rent: 1 hub $25 · 2 hubs $50 · 3 hubs $100 · 4 hubs $200'
          : 'Utility Rent: 4× dice (1 owned) · 10× dice (both owned)';

      middleCards += `<div class="tycoon-deed">
        <div class="tycoon-deed-head">
          <strong>${spaceWatermark(sp)} ${sp.name}</strong>
          <span>${owner === null ? `For sale · $${sp.price}` : `Owner: ${escapeHtml(seatDisplayName(owner + 1))}${state.mortgaged[selectedSpace] ? ' (Mortgaged)' : ''}`}</span>
          <button type="button" class="icon-button" data-tycoon="closeInspect" aria-label="Close deed">×</button>
        </div>
        <p class="tycoon-deed-rent">${rentInfo}</p>
        ${isMine ? `<div class="tycoon-actions">
          ${canBuild ? `<button type="button" class="button button-primary" data-tycoon="build" data-space="${selectedSpace}" ${active.cash < sp.houseCost ? 'disabled' : ''}>Build ${level === 4 ? 'Hotel' : 'House'} ($${sp.houseCost})</button>` : ''}
          ${!state.mortgaged[selectedSpace] ? `<button type="button" class="button button-outline" data-tycoon="mortgage" data-space="${selectedSpace}">Mortgage (+$${Math.floor(sp.price / 2)})</button>` : `<button type="button" class="button button-outline" data-tycoon="unmortgage" data-space="${selectedSpace}" ${active.cash < Math.ceil(sp.price * 0.55) ? 'disabled' : ''}>Unmortgage (-$${Math.ceil(sp.price * 0.55)})</button>`}
        </div>` : ''}
      </div>`;
    }

    if (showTrade && canPlay && (state.phase === 'manage' || state.phase === 'roll')) {
      const others = state.players.filter((p) => !p.bankrupt && p.id !== active.id);
      const myProps = TYCOON_BOARD.map((s, i) => ({ s, i })).filter(({ i }) => state.owners[i] === active.id && state.houses[i] === 0);
      const otherProps = TYCOON_BOARD.map((s, i) => ({ s, i })).filter(({ i }) => state.owners[i] !== null && state.owners[i] !== active.id && state.houses[i] === 0);
      middleCards += `<form class="tycoon-trade-form" id="tycoon-trade-form">
        <div class="tycoon-deed-head"><strong>Propose Trade</strong><button type="button" class="icon-button" data-tycoon="toggleTrade" aria-label="Close trade">×</button></div>
        <div class="trade-row">
          <label>With <select name="to">${others.map((p) => `<option value="${p.id}">${escapeHtml(seatDisplayName(p.id + 1))}</option>`).join('')}</select></label>
          <label>Offer $ <input name="offerCash" type="number" min="0" max="${active.cash}" value="0"></label>
          <label>Ask $ <input name="requestCash" type="number" min="0" value="0"></label>
        </div>
        ${myProps.length ? `<div class="trade-chips"><span>Your cities:</span>${myProps.map(({ s, i }) => `<label><input type="checkbox" name="offerProps" value="${i}">${s.name}</label>`).join('')}</div>` : ''}
        ${otherProps.length ? `<div class="trade-chips"><span>Their cities:</span>${otherProps.map(({ s, i }) => `<label><input type="checkbox" name="requestProps" value="${i}">${s.name} (${escapeHtml(seatDisplayName(state.owners[i] + 1))})</label>`).join('')}</div>` : ''}
        <button type="submit" class="button button-primary">Send Trade Offer</button>
      </form>`;
    }

    // Bottom split dashboard: Player Portfolios (left) + Live Activity Log (right)
    const portfolioHtml = state.players.map((p, i) => {
      const owned = TYCOON_BOARD.map((sp, idx) => ({ sp, idx })).filter(({ idx }) => state.owners[idx] === i);
      const dots = owned.map(({ sp }) => (
        `<span class="portfolio-pip ${sp.group ? `tycoon-bar-${sp.group}` : 'portfolio-pip-special'}" title="${sp.name}"></span>`
      )).join('');
      const turnClass = !isOver && state.turn === i ? ' active' : '';
      return `<div class="portfolio-card${turnClass}${p.bankrupt ? ' bankrupt' : ''}">
        <div class="portfolio-top">
          <span class="tycoon-strip-icon">${tokenIcon(p.token, i + 1)}</span>
          <strong>${escapeHtml(seatDisplayName(i + 1))}</strong>
          <span class="portfolio-cash">${p.bankrupt ? 'OUT' : `$${p.cash}`}</span>
        </div>
        <div class="portfolio-props">${dots || '<span class="portfolio-none">No properties yet</span>'}${p.jail ? '<span class="portfolio-tag">🔒 Jail</span>' : ''}${p.jailCards ? `<span class="portfolio-tag">🎫×${p.jailCards}</span>` : ''}</div>
      </div>`;
    }).join('');

    const logHtml = `<div class="tycoon-log-panel"><h4>Activity Feed</h4><ul class="tycoon-log" aria-label="Game log">${state.log.slice(0, 6).map((entry) => `<li>${escapeHtml(formatLog(entry, seatDisplayName))}</li>`).join('')}</ul></div>`;

    const bottomDashboard = `<div class="tycoon-bottom-grid"><div class="tycoon-portfolio-panel"><h4>Players &amp; Properties</h4><div class="portfolio-list">${portfolioHtml}</div></div>${logHtml}</div>`;

    const overlayHtml = diceOverlay ? `
      <div class="tycoon-dice-overlay" role="status" aria-live="polite">
        <div class="tycoon-dice-stage">
          <div class="cine-dice-pair">${dieHtml(diceOverlay.d1, diceOverlay.rolling)}${dieHtml(diceOverlay.d2, diceOverlay.rolling)}</div>
          <p class="cine-dice-caption">${diceOverlay.rolling ? 'Rolling…' : `Rolled ${diceOverlay.d1 + diceOverlay.d2}!`}</p>
        </div>
      </div>` : '';

    area.innerHTML = `<div class="tycoon-board-wrap"><div class="tycoon-board-40">${spacesHtml}<div class="tycoon-center-40">${decksHtml}${turnStageHtml}${middleCards}${bottomDashboard}${overlayHtml}</div></div></div>`;
  }

  function handleClick(button, ctx) {
    const kind = button.dataset.tycoon;
    if (!kind) return false;
    globalThis.GameSfx?.unlock();
    const { state, online, notice, sendOnline, rerender, setPlayers } = ctx;

    if (kind === 'inspect') {
      const idx = Number(button.dataset.space);
      selectedSpace = selectedSpace === idx ? null : idx;
      sfx('uiTap');
      rerender();
      return true;
    }
    if (kind === 'closeInspect') {
      selectedSpace = null;
      rerender();
      return true;
    }
    if (kind === 'toggleTrade') {
      showTrade = !showTrade;
      sfx('uiTap');
      rerender();
      return true;
    }
    if (kind === 'localPicker') {
      localPicker = Number(button.dataset.player) || 0;
      rerender();
      return true;
    }
    if (kind === 'hostStart') {
      if (online) {
        sendOnline({ type: 'move', kind: 'hostStart' });
      } else {
        const select = document.querySelector('#tycoon-players');
        const count = select ? Number(select.value) : state.players.length;
        setPlayers(count);
        startTokenSelect(state, count, Date.now());
        localPicker = 0;
        rerender();
      }
      return true;
    }
    if (kind === 'pickToken') {
      const token = button.dataset.token;
      if (online) {
        sendOnline({ type: 'move', kind: 'pickToken', token });
      } else {
        const err = pickToken(state, localPicker, token, Date.now());
        notice.textContent = err || '';
        if (!err) {
          const nextUnpicked = state.players.findIndex((p) => !p.token);
          if (nextUnpicked !== -1) localPicker = nextUnpicked;
          rerender();
        }
      }
      return true;
    }

    const space = button.dataset.space !== undefined ? Number(button.dataset.space) : undefined;
    if (online) {
      sendOnline({ type: 'move', kind, space });
    } else {
      const actor = (kind === 'tradeAccept' || kind === 'tradeDecline') && state.trade ? state.trade.to : state.turn;
      const err = tycoonAction(state, { kind, space }, Math.random, actor);
      notice.textContent = err || '';
      if (!err) rerender();
    }
    return true;
  }

  function handleTradeSubmit(form, ctx) {
    globalThis.GameSfx?.unlock();
    const { state, online, notice, sendOnline, rerender } = ctx;
    const data = new FormData(form);
    const payload = {
      kind: 'tradePropose',
      to: Number(data.get('to')),
      offerCash: Number(data.get('offerCash') || 0),
      requestCash: Number(data.get('requestCash') || 0),
      offerProps: data.getAll('offerProps').map(Number),
      requestProps: data.getAll('requestProps').map(Number),
    };
    showTrade = false;
    if (online) {
      sendOnline({ type: 'move', ...payload });
    } else {
      const err = tycoonAction(state, payload, Math.random, state.turn);
      notice.textContent = err || '';
      rerender();
    }
  }

  globalThis.TycoonUI = { render, handleClick, handleTradeSubmit, resetUiState };
})();
