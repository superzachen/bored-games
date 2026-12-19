(() => {
  const {
    INITIAL_MELD_MIN,
    validateSet,
    validateTurn,
    commitTurn,
    drawTile,
    rackPenalty,
    sortRackByNumber,
    sortRackByColor,
  } = RummikubRules;

  let draftKey = null;
  let draftTable = [];
  let draftRack = [];
  let rackTileIdsAtTurnStart = new Set();
  let undoStack = [];
  let selectedTileId = null;
  let sortMode = 'number'; // 'number' | 'color'
  let revealedTurnKey = null;
  let activeDrag = null;
  let suppressClickUntil = 0;
  let dndBoundArea = null;
  let latestCtx = null;
  let prevTurnNumber = null;
  let prevOver = false;
  let lastDrawn = null; // { player, tile, turnNumber }

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  function playSfx(name) {
    globalThis.GameSfx?.play(name);
  }

  function tileTilt(id) {
    const hash = ((id * 2654435761) >>> 0) % 1000;
    return (((hash / 1000) * 6.0) - 3.0).toFixed(2);
  }

  function tileOffsetY(id) {
    const hash = (((id + 17) * 1597334677) >>> 0) % 1000;
    return (((hash / 1000) * 5.0) - 2.5).toFixed(1);
  }

  function setJitterStyle(set, idx) {
    const seed = (set[0]?.id ?? idx) + 101;
    const h1 = ((seed * 2654435761) >>> 0) % 1000;
    const h2 = ((seed * 2246822519) >>> 0) % 1000;
    const h3 = ((seed * 3266489917) >>> 0) % 1000;
    const tilt = (((h1 / 1000) * 4.8) - 2.4).toFixed(2);
    const sx = (((h2 / 1000) * 8.0) - 4.0).toFixed(1);
    const sy = (((h3 / 1000) * 10.0) - 4.0).toFixed(1);
    return `--set-tilt:${tilt}deg;--set-x:${sx}px;--set-y:${sy}px`;
  }

  function resetUiState() {
    draftKey = null;
    draftTable = [];
    draftRack = [];
    rackTileIdsAtTurnStart = new Set();
    undoStack = [];
    selectedTileId = null;
    revealedTurnKey = null;
    cleanupDrag();
    prevTurnNumber = null;
    prevOver = false;
    lastDrawn = null;
  }

  function cloneSets(sets) {
    return sets.map((set) => set.map((t) => ({ ...t })));
  }

  function sortRack(rack) {
    return sortMode === 'color' ? sortRackByColor(rack) : sortRackByNumber(rack);
  }

  function getPoolCount(state) {
    return typeof state.poolCount === 'number' ? state.poolCount : state.pool.length;
  }

  function getRackCount(state, idx) {
    if (Array.isArray(state.rackCounts)) return state.rackCounts[idx];
    return state.racks[idx]?.length ?? 0;
  }

  function getViewerIndex(state, online) {
    if (online) return online.seat - 1;
    return state.turn;
  }

  function syncDraft(state, viewerIdx, online) {
    const rack = state.racks[viewerIdx] || [];
    const poolCount = getPoolCount(state);
    const key = `${online ? 'on' : 'off'}:${state.turnNumber}:${state.turn}:${viewerIdx}:${state.table.length}:${rack.length}:${poolCount}:${state.over}`;
    if (draftKey === key) return;
    draftKey = key;
    draftTable = cloneSets(state.table);
    draftRack = sortRack(rack);
    rackTileIdsAtTurnStart = new Set(rack.map((t) => t.id));
    undoStack = [];
    selectedTileId = null;
    if (!online && state.turnNumber === 1) {
      revealedTurnKey = `${state.turnNumber}:${state.turn}`;
    }
  }

  function pushUndo() {
    undoStack.push({
      table: cloneSets(draftTable),
      rack: draftRack.map((t) => ({ ...t })),
    });
    if (undoStack.length > 60) undoStack.shift();
  }

  function findTileLocation(tileId) {
    const rIdx = draftRack.findIndex((t) => t.id === tileId);
    if (rIdx !== -1) return { where: 'rack', index: rIdx, tile: draftRack[rIdx] };
    for (let s = 0; s < draftTable.length; s++) {
      const tIdx = draftTable[s].findIndex((t) => t.id === tileId);
      if (tIdx !== -1) return { where: 'table', setIndex: s, tileIndex: tIdx, tile: draftTable[s][tIdx] };
    }
    return null;
  }

  function canMoveTile(state, viewerIdx, tileId) {
    const loc = findTileLocation(tileId);
    if (!loc) return false;
    if (loc.where === 'rack') return true;
    return Boolean(state.melded[viewerIdx] || rackTileIdsAtTurnStart.has(tileId));
  }

  function moveTileToSet(state, viewerIdx, tileId, targetSetIdx, side = 'end') {
    if (!canMoveTile(state, viewerIdx, tileId)) return false;
    const loc = findTileLocation(tileId);
    if (!loc) return false;

    if (!state.melded[viewerIdx] && targetSetIdx >= 0 && targetSetIdx < draftTable.length) {
      const targetSet = draftTable[targetSetIdx];
      if (targetSet.some((t) => !rackTileIdsAtTurnStart.has(t.id))) {
        playSfx('invalid');
        if (latestCtx) {
          latestCtx.notice.textContent = 'Before your 30-point initial meld, place tiles into a new set.';
        }
        return false;
      }
    }

    pushUndo();
    let tile;
    if (loc.where === 'rack') {
      [tile] = draftRack.splice(loc.index, 1);
    } else {
      [tile] = draftTable[loc.setIndex].splice(loc.tileIndex, 1);
      if (draftTable[loc.setIndex].length === 0) {
        draftTable.splice(loc.setIndex, 1);
        if (targetSetIdx > loc.setIndex) targetSetIdx -= 1;
      }
    }

    if (targetSetIdx < 0 || targetSetIdx >= draftTable.length) {
      draftTable.push([tile]);
    } else if (side === 'start') {
      draftTable[targetSetIdx].unshift(tile);
    } else {
      draftTable[targetSetIdx].push(tile);
    }

    selectedTileId = null;
    playSfx('tilePlace');
    return true;
  }

  function moveTileToRack(tileId) {
    const loc = findTileLocation(tileId);
    if (!loc || loc.where !== 'table') return false;
    if (!rackTileIdsAtTurnStart.has(tileId)) {
      playSfx('invalid');
      if (latestCtx) {
        latestCtx.notice.textContent = 'Tiles already on the table at the start of the turn cannot return to your rack.';
      }
      return false;
    }
    pushUndo();
    const [tile] = draftTable[loc.setIndex].splice(loc.tileIndex, 1);
    if (draftTable[loc.setIndex].length === 0) {
      draftTable.splice(loc.setIndex, 1);
    }
    draftRack.push(tile);
    draftRack = sortRack(draftRack);
    selectedTileId = null;
    playSfx('tileRack');
    return true;
  }

  function computeDraftMeldPoints(state, viewerIdx) {
    if (state.melded[viewerIdx]) return null;
    let total = 0;
    for (const set of draftTable) {
      if (set.length === 0) continue;
      if (set.every((t) => rackTileIdsAtTurnStart.has(t.id))) {
        const res = validateSet(set);
        if (res.valid) total += res.points;
      }
    }
    return total;
  }

  function formatTileName(tile) {
    if (!tile) return '';
    if (tile.joker) return `${tile.color[0].toUpperCase()}${tile.color.slice(1)} Joker`;
    return `${tile.color[0].toUpperCase()}${tile.color.slice(1)} ${tile.number}`;
  }

  function tileHtml(tile, { selected = false, movable = false, fromRack = false, justDrawn = false, disabled = false, compact = false } = {}) {
    const colorClass = tile.joker ? `rummi-joker rummi-joker-${tile.color}` : `rummi-color-${tile.color}`;
    const label = tile.joker
      ? `${tile.color} joker`
      : `${tile.color} ${tile.number}`;
    const content = tile.joker
      ? '<span class="rummi-joker-face" aria-hidden="true">☺</span><span class="rummi-joker-tag" aria-hidden="true">JOKER</span>'
      : `<span class="rummi-num">${tile.number}</span><span class="rummi-pip" aria-hidden="true"></span>`;
    const newBadge = justDrawn ? '<span class="rummi-new-tag" aria-hidden="true">NEW</span>' : '';
    const cls = [
      'rummi-tile',
      colorClass,
      selected ? 'selected' : '',
      fromRack ? 'from-rack' : '',
      justDrawn ? 'just-drawn' : '',
      compact ? 'compact' : '',
    ].filter(Boolean).join(' ');
    const tiltStyle = `--tilt:${tileTilt(tile.id)}deg;--ty:${tileOffsetY(tile.id)}px`;

    if (disabled) {
      return `<span class="${cls}" style="${tiltStyle}" aria-label="${escapeHtml(label)}${justDrawn ? ', just drawn' : ''}">${newBadge}${content}</span>`;
    }
    return `<button type="button" class="${cls}" style="${tiltStyle}" data-rummi-tile="${tile.id}" ${movable ? 'data-rummi-movable="1"' : ''} draggable="false" aria-label="${escapeHtml(label)}${justDrawn ? ', just drawn' : ''}${selected ? ', selected' : ''}" aria-pressed="${selected}">${newBadge}${content}</button>`;
  }

  function opponentSeatHtml(state, seatIdx, seatDisplayName, sideClass) {
    const active = !state.over && state.turn === seatIdx;
    const isWinner = state.over && state.winners.includes(seatIdx);
    const count = getRackCount(state, seatIdx);
    const visibleBacks = Math.min(count, sideClass === 'side' ? 10 : 14);
    const backs = Array.from({ length: visibleBacks }, (_, k) => {
      const tilt = tileTilt(seatIdx * 31 + k * 7);
      return `<span class="rummi-opp-back" style="--tilt:${tilt}deg" aria-hidden="true"></span>`;
    }).join('');
    const meldedTag = state.melded[seatIdx] ? '✓ Melded' : '30pt';
    return `
      <div class="rummi-opp rummi-opp-${sideClass}${active ? ' active' : ''}${isWinner ? ' winner' : ''}">
        <div class="rummi-opp-meta">
          <span class="room-dot room-dot-words-${seatIdx + 1}" aria-hidden="true"></span>
          <strong>${escapeHtml(seatDisplayName(seatIdx + 1))}</strong>
          <span class="rummi-opp-count">${count}</span>
          <span class="rummi-opp-meld${state.melded[seatIdx] ? ' done' : ''}">${meldedTag}</span>
          ${active ? '<span class="rummi-turn-dot" aria-label="Active turn"></span>' : ''}
        </div>
        <div class="rummi-opp-rack" aria-label="${count} hidden tiles">
          ${backs || '<span class="rummi-opp-empty">Empty!</span>'}
        </div>
      </div>`;
  }

  function formatLastAction(state, seatDisplayName, viewerIdx) {
    const act = state.lastAction;
    if (!act) return 'Open with 30+ points in runs or groups.';
    const name = seatDisplayName(act.player + 1);
    if (act.type === 'draw') {
      if (act.tile && act.player === viewerIdx) {
        return `You drew ${formatTileName(act.tile)}.`;
      }
      return `${name} drew a tile.`;
    }
    if (act.type === 'pass') return `${name} passed.`;
    if (act.type === 'play') {
      const meldNote = act.initialMeld ? ` · ${act.initialMeld}pt meld` : '';
      return `${name} played ${act.count} ${act.count === 1 ? 'tile' : 'tiles'}${meldNote}.`;
    }
    return '';
  }

  function cleanupDrag() {
    if (!activeDrag) return;
    if (activeDrag.holdTimer) clearTimeout(activeDrag.holdTimer);
    if (activeDrag.ghost) activeDrag.ghost.remove();
    if (activeDrag.sourceBtn) activeDrag.sourceBtn.classList.remove('dragging');
    if (dndBoundArea) {
      dndBoundArea.classList.remove('rummi-is-dragging');
      for (const el of dndBoundArea.querySelectorAll('.drop-hover, .drop-left, .drop-right')) {
        el.classList.remove('drop-hover', 'drop-left', 'drop-right');
      }
    }
    activeDrag = null;
  }

  function resolveDropTarget(area, clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el || !area.contains(el)) return null;
    const setEl = el.closest('[data-rummi-drop-set]');
    if (setEl) {
      const rect = setEl.getBoundingClientRect();
      const side = clientX < rect.left + rect.width / 2 ? 'start' : 'end';
      return { kind: 'set', el: setEl, setIdx: Number(setEl.dataset.rummiDropSet), side };
    }
    const newEl = el.closest('[data-rummi-drop-new]');
    if (newEl) return { kind: 'new', el: newEl };
    const rackEl = el.closest('[data-rummi-drop-rack]');
    if (rackEl) return { kind: 'rack', el: rackEl };
    const tableEl = el.closest('.rummi-table');
    if (tableEl) return { kind: 'new', el: tableEl };
    return null;
  }

  function bindDnd(area) {
    if (dndBoundArea === area) return;
    dndBoundArea = area;

    function updateGhostPos(drag, x, y) {
      if (!drag.ghost) return;
      const yOffset = drag.pointerType === 'touch' ? -36 : -6;
      drag.ghost.style.left = `${x}px`;
      drag.ghost.style.top = `${y + yOffset}px`;
    }

    function updateHover(drag, x, y) {
      for (const el of area.querySelectorAll('.drop-hover, .drop-left, .drop-right')) {
        el.classList.remove('drop-hover', 'drop-left', 'drop-right');
      }
      const target = resolveDropTarget(area, x, y);
      drag.target = target;
      if (!target) return;
      target.el.classList.add('drop-hover');
      if (target.kind === 'set') {
        target.el.classList.add(target.side === 'start' ? 'drop-left' : 'drop-right');
      }
    }

    function beginDrag(drag) {
      if (!activeDrag || activeDrag !== drag || drag.dragging) return;
      drag.dragging = true;
      playSfx('tileClick');
      const ghost = document.createElement('div');
      ghost.className = `${drag.sourceBtn.className.replace(/\bselected\b|\bjust-drawn\b/g, '')} rummi-drag-ghost`;
      ghost.innerHTML = drag.sourceBtn.innerHTML;
      const host = area.closest('dialog') || document.body;
      host.appendChild(ghost);
      drag.ghost = ghost;
      drag.sourceBtn.classList.add('dragging');
      area.classList.add('rummi-is-dragging');
      updateGhostPos(drag, drag.lastX, drag.lastY);
      updateHover(drag, drag.lastX, drag.lastY);
    }

    area.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const btn = event.target.closest('[data-rummi-tile][data-rummi-movable="1"]');
      if (!btn) return;
      cleanupDrag();
      const drag = {
        tileId: Number(btn.dataset.rummiTile),
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        sourceBtn: btn,
        dragging: false,
        ghost: null,
        target: null,
        holdTimer: null,
      };
      activeDrag = drag;
      if (event.pointerType === 'touch') {
        drag.holdTimer = setTimeout(() => beginDrag(drag), 130);
      }
    });

    window.addEventListener('pointermove', (event) => {
      if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
      activeDrag.lastX = event.clientX;
      activeDrag.lastY = event.clientY;
      const dist = Math.hypot(event.clientX - activeDrag.startX, event.clientY - activeDrag.startY);

      if (!activeDrag.dragging) {
        if (activeDrag.pointerType === 'touch') {
          if (dist > 10) cleanupDrag(); // User is scrolling — don't hijack!
        } else if (dist > 5) {
          beginDrag(activeDrag);
        }
        return;
      }

      updateGhostPos(activeDrag, event.clientX, event.clientY);
      updateHover(activeDrag, event.clientX, event.clientY);
    });

    window.addEventListener('touchmove', (event) => {
      if (activeDrag?.dragging) event.preventDefault();
    }, { passive: false });

    function finishDrag(event) {
      if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
      const drag = activeDrag;
      const wasDragging = drag.dragging;
      const target = wasDragging ? resolveDropTarget(area, event.clientX, event.clientY) : null;
      const tileId = drag.tileId;
      cleanupDrag();

      if (!wasDragging) return;
      suppressClickUntil = Date.now() + 260;
      if (!target || !latestCtx) return;

      const { state, online, notice, rerender } = latestCtx;
      const viewerIdx = getViewerIndex(state, online);
      notice.textContent = '';
      if (target.kind === 'new') {
        if (moveTileToSet(state, viewerIdx, tileId, -1)) rerender();
      } else if (target.kind === 'set') {
        if (moveTileToSet(state, viewerIdx, tileId, target.setIdx, target.side)) rerender();
      } else if (target.kind === 'rack') {
        if (moveTileToRack(tileId)) rerender();
      }
    }

    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', () => cleanupDrag());
  }

  function render(ctx) {
    latestCtx = ctx;
    const { state, online, area, status, restart, players, seatDisplayName } = ctx;
    bindDnd(area);

    const viewerIdx = getViewerIndex(state, online);

    // Sync turn-finished sound for everyone + remember what viewer drew
    if (prevTurnNumber === null || state.turnNumber < prevTurnNumber) {
      prevTurnNumber = state.turnNumber;
      prevOver = Boolean(state.over);
      if (state.lastAction?.type === 'draw' && state.lastAction.tile && state.lastAction.player === viewerIdx) {
        lastDrawn = { player: viewerIdx, tile: state.lastAction.tile, turnNumber: state.turnNumber };
      } else if (state.turnNumber <= 1) {
        lastDrawn = null;
      }
    } else if (state.turnNumber > prevTurnNumber || (state.over && !prevOver)) {
      if (state.over && !prevOver) {
        playSfx('win');
      } else if (state.lastAction?.type === 'play') {
        playSfx(state.lastAction.initialMeld ? 'meldSuccess' : 'turnCommit');
      } else if (state.lastAction?.type === 'draw') {
        playSfx('tileDraw');
      } else if (state.lastAction?.type === 'pass') {
        playSfx('turnEnd');
      }
      if (state.lastAction?.type === 'draw' && state.lastAction.tile && state.lastAction.player === viewerIdx) {
        lastDrawn = { player: viewerIdx, tile: state.lastAction.tile, turnNumber: state.turnNumber };
      } else if (lastDrawn && state.lastAction?.player === viewerIdx && state.lastAction.type !== 'draw') {
        lastDrawn = null;
      }
      prevTurnNumber = state.turnNumber;
      prevOver = Boolean(state.over);
    }

    syncDraft(state, viewerIdx, online);

    const poolCount = getPoolCount(state);
    const turnKey = `${state.turnNumber}:${state.turn}`;
    const needsReveal = !online && !state.over && revealedTurnKey !== turnKey;
    const isMyTurn = online
      ? Boolean(online.room.ready && !state.over && state.turn === viewerIdx)
      : (!state.over && !needsReveal);

    let turnBanner = '';
    if (online) {
      const { room } = online;
      const missing = room.players.filter((p) => !p).length;
      if (restart) restart.textContent = state.over ? 'Rematch' : 'Restart';
      if (!room.ready) {
        turnBanner = `Waiting for ${missing} more ${missing === 1 ? 'player' : 'players'}…`;
      } else if (state.over) {
        if (state.winner !== null) {
          turnBanner = state.winner === viewerIdx
            ? 'You win Rummikub!'
            : `${seatDisplayName(state.winner + 1)} wins!`;
        } else {
          const namesList = state.winners.map((w) => seatDisplayName(w + 1)).join(' & ');
          turnBanner = `Blocked tie: ${namesList}`;
        }
      } else if (isMyTurn) {
        turnBanner = state.melded[viewerIdx]
          ? 'Your turn — play or rearrange'
          : `Your turn — open with ${INITIAL_MELD_MIN}+ pts or draw`;
      } else {
        turnBanner = `Waiting for ${seatDisplayName(state.turn + 1)}…`;
      }
    } else {
      if (restart) restart.textContent = 'Restart';
      if (state.over) {
        if (state.winner !== null) {
          turnBanner = `${seatDisplayName(state.winner + 1)} wins!`;
        } else {
          const namesList = state.winners.map((w) => seatDisplayName(w + 1)).join(' & ');
          turnBanner = `Blocked tie: ${namesList}`;
        }
      } else if (needsReveal) {
        turnBanner = `Pass to ${seatDisplayName(state.turn + 1)}`;
      } else {
        turnBanner = `${seatDisplayName(state.turn + 1)}’s turn`;
      }
    }
    status.textContent = turnBanner;

    const turnCheck = isMyTurn
      ? validateTurn(state, viewerIdx, draftTable.map((s) => s.map((t) => t.id)))
      : { ok: false };
    const draftMeldPts = isMyTurn ? computeDraftMeldPoints(state, viewerIdx) : null;
    const hasDraftChanges = undoStack.length > 0;

    // Seat opponents around the table relative to viewerIdx
    const opponents = [];
    for (let offset = 1; offset < state.playerCount; offset++) {
      opponents.push((viewerIdx + offset) % state.playerCount);
    }

    let topSeatsHtml = '';
    let leftSeatHtml = '';
    let rightSeatHtml = '';
    if (state.playerCount === 2) {
      topSeatsHtml = `<div class="rummi-seats-top seats-2">${opponentSeatHtml(state, opponents[0], seatDisplayName, 'top')}</div>`;
    } else if (state.playerCount === 3) {
      topSeatsHtml = `<div class="rummi-seats-top seats-3">${opponentSeatHtml(state, opponents[0], seatDisplayName, 'top')}${opponentSeatHtml(state, opponents[1], seatDisplayName, 'top')}</div>`;
    } else {
      leftSeatHtml = `<div class="rummi-seat-left">${opponentSeatHtml(state, opponents[0], seatDisplayName, 'side')}</div>`;
      topSeatsHtml = `<div class="rummi-seats-top seats-4">${opponentSeatHtml(state, opponents[1], seatDisplayName, 'top')}</div>`;
      rightSeatHtml = `<div class="rummi-seat-right">${opponentSeatHtml(state, opponents[2], seatDisplayName, 'side')}</div>`;
    }

    const localOptions = online ? '' : `
      <label class="rummi-players-pick" for="rummi-players">Players
        <select id="rummi-players">${[2, 3, 4].map((c) => `<option value="${c}"${c === players ? ' selected' : ''}>${c}</option>`).join('')}</select>
      </label>`;

    const displayTable = isMyTurn ? draftTable : state.table;
    const tableSetsHtml = displayTable.map((set, idx) => {
      const res = validateSet(set);
      const lockedForPreMeld = isMyTurn && !state.melded[viewerIdx] && set.some((t) => !rackTileIdsAtTurnStart.has(t.id));
      const tilesHtml = set.map((tile) => {
        const fromRack = isMyTurn && rackTileIdsAtTurnStart.has(tile.id);
        const movable = isMyTurn && (state.melded[viewerIdx] || fromRack);
        return tileHtml(tile, {
          selected: selectedTileId === tile.id,
          movable,
          fromRack,
          disabled: !movable,
        });
      }).join('');

      const canDropHere = isMyTurn && !lockedForPreMeld;
      const showInsertSlots = canDropHere && selectedTileId !== null;
      const invalidMeta = res.valid
        ? ''
        : `<div class="rummi-set-meta"><span class="rummi-set-badge invalid">${escapeHtml(res.reason)}</span></div>`;

      return `
        <div class="rummi-set${res.valid ? ' is-valid' : ' is-invalid'}${lockedForPreMeld ? ' is-locked' : ''}" style="${setJitterStyle(set, idx)}" ${canDropHere ? `data-rummi-drop-set="${idx}"` : ''}>
          <div class="rummi-set-tiles">
            ${showInsertSlots ? `<button type="button" class="rummi-slot-btn" data-rummi-act="place-set" data-set="${idx}" data-side="start" aria-label="Insert at start of set ${idx + 1}">+</button>` : ''}
            ${tilesHtml}
            ${showInsertSlots ? `<button type="button" class="rummi-slot-btn" data-rummi-act="place-set" data-set="${idx}" data-side="end" aria-label="Insert at end of set ${idx + 1}">+</button>` : ''}
          </div>
          ${invalidMeta}
        </div>`;
    }).join('');

    const newSetZone = isMyTurn ? `
      <button type="button" class="rummi-new-set${selectedTileId !== null ? ' ready' : ''}" data-rummi-act="new-set" data-rummi-drop-new="1">
        <span class="rummi-new-set-plus" aria-hidden="true">+</span>
        <span>${selectedTileId !== null ? 'Place in new set' : 'New set'}</span>
      </button>` : '';

    const tableEmptyHtml = displayTable.length === 0 && !isMyTurn
      ? '<p class="rummi-table-empty">Table is clear — open with 30+ points.</p>'
      : '';

    const meldPill = (isMyTurn && draftMeldPts !== null)
      ? `<span class="rummi-meld-pill${draftMeldPts >= INITIAL_MELD_MIN ? ' met' : ''}">Meld: <strong>${draftMeldPts}</strong>/${INITIAL_MELD_MIN}</span>`
      : '';

    const selectedOnTableFromRack = isMyTurn && selectedTileId !== null && rackTileIdsAtTurnStart.has(selectedTileId)
      && findTileLocation(selectedTileId)?.where === 'table';

    const restartLabel = online && state.over ? 'Rematch' : 'Restart';

    let bottomSectionHtml = '';
    if (state.over) {
      const rows = Array.from({ length: state.playerCount }, (_, i) => {
        const rack = state.racks[i] || [];
        const penalty = rackPenalty(rack);
        const score = state.scores?.[i] ?? 0;
        const isWin = state.winners.includes(i);
        const tilesMarkup = rack.length
          ? rack.map((t) => tileHtml(t, { disabled: true, compact: true })).join('')
          : '<span class="rummi-cleared">Rack cleared!</span>';
        return `
          <div class="rummi-score-row${isWin ? ' winner' : ''}">
            <div class="rummi-score-head">
              <strong>${isWin ? '🏆 ' : ''}${escapeHtml(seatDisplayName(i + 1))}</strong>
              <span class="rummi-score-pts">${score >= 0 ? `+${score}` : score} pts</span>
              <span class="rummi-score-pen">(Remaining: ${penalty} pts)</span>
            </div>
            <div class="rummi-score-tiles">${tilesMarkup}</div>
          </div>`;
      }).join('');
      bottomSectionHtml = `
        <section class="rummi-scoreboard" aria-label="Final scores">
          <div class="rummi-score-top">
            <h3>Final Scores</h3>
            <button type="button" class="button button-primary rummi-mini-btn" data-rummi-act="restart">${restartLabel}</button>
          </div>
          ${rows}
        </section>`;
    } else if (needsReveal) {
      bottomSectionHtml = `
        <section class="rummi-privacy" aria-label="Pass device">
          <p>Pass the device to <strong>${escapeHtml(seatDisplayName(state.turn + 1))}</strong> so nobody peeks.</p>
          <div class="rummi-privacy-actions">
            <button type="button" class="button button-primary" data-rummi-act="reveal">Reveal ${escapeHtml(seatDisplayName(state.turn + 1))}’s rack</button>
          </div>
        </section>`;
    } else {
      const rackTiles = isMyTurn ? draftRack : sortRack(state.racks[viewerIdx] || []);
      const drawnTileId = lastDrawn && lastDrawn.player === viewerIdx && rackTiles.some((t) => t.id === lastDrawn.tile.id)
        ? lastDrawn.tile.id
        : null;
      const drewPill = drawnTileId !== null
        ? `<span class="rummi-drew-pill rummi-drew-${lastDrawn.tile.color}">Drew <strong>${escapeHtml(formatTileName(lastDrawn.tile))}</strong></span>`
        : '';
      const rackHtml = rackTiles.length
        ? rackTiles.map((tile) => tileHtml(tile, {
          selected: selectedTileId === tile.id,
          movable: isMyTurn,
          justDrawn: tile.id === drawnTileId,
          disabled: !isMyTurn,
        })).join('')
        : '<span class="rummi-cleared">All tiles placed! Click Commit turn to win!</span>';

      const drawLabel = poolCount > 0 ? `Draw (${poolCount})` : 'Pass';
      const myCount = rackTiles.length;
      const myActive = !state.over && state.turn === viewerIdx;
      const myMelded = state.melded[viewerIdx];

      bottomSectionHtml = `
        <section class="rummi-wood-rack${myActive ? ' is-active' : ''}" data-rummi-drop-rack="1" aria-label="Your tile rack">
          <div class="rummi-rack-shelf">
            <div class="rummi-rack-tiles">${rackHtml}</div>
          </div>
          <div class="rummi-rack-rail">
            <div class="rummi-me-plate">
              <span class="room-dot room-dot-words-${viewerIdx + 1}" aria-hidden="true"></span>
              <strong>${escapeHtml(seatDisplayName(viewerIdx + 1))}${online ? ' (you)' : ''}</strong>
              <span class="rummi-me-count">${myCount} ${myCount === 1 ? 'tile' : 'tiles'}</span>
              <span class="rummi-opp-meld${myMelded ? ' done' : ''}">${myMelded ? '✓ Melded' : '30pt needed'}</span>
              ${meldPill}
              ${drewPill}
            </div>
            <div class="rummi-rack-tools">
              <button type="button" class="button button-outline rummi-mini-btn${sortMode === 'number' ? ' active' : ''}" data-rummi-act="sort-number">Sort 123</button>
              <button type="button" class="button button-outline rummi-mini-btn${sortMode === 'color' ? ' active' : ''}" data-rummi-act="sort-color">Sort Color</button>
              ${selectedOnTableFromRack ? '<button type="button" class="button button-outline rummi-mini-btn" data-rummi-act="return-selected">↩ Return</button>' : ''}
            </div>
          </div>
          <div class="rummi-footer-bar">
            <div class="rummi-actions">
              <button type="button" class="button button-primary" data-rummi-act="commit" ${isMyTurn && turnCheck.ok ? '' : 'disabled'}>Commit turn</button>
              <button type="button" class="button button-outline" data-rummi-act="draw" ${isMyTurn ? '' : 'disabled'}>${drawLabel}</button>
              <button type="button" class="button button-outline" data-rummi-act="undo" ${isMyTurn && hasDraftChanges ? '' : 'disabled'}>Undo</button>
              <button type="button" class="button button-outline" data-rummi-act="reset" ${isMyTurn && hasDraftChanges ? '' : 'disabled'}>Reset</button>
            </div>
            ${localOptions ? `<div class="rummi-footer-right">${localOptions}</div>` : ''}
          </div>
        </section>`;
    }

    area.innerHTML = `
      <div class="rummi-arena rummi-p${state.playerCount}">
        ${topSeatsHtml}
        <div class="rummi-mid-row">
          ${leftSeatHtml}
          <section class="rummi-table" aria-label="Shared table">
            <div class="rummi-table-hud">
              <span class="rummi-turn-pill${isMyTurn ? ' mine' : ''}">${escapeHtml(turnBanner)}</span>
              <span class="rummi-log-pill">${escapeHtml(formatLastAction(state, seatDisplayName, viewerIdx))}</span>
              <span class="rummi-pool-pill" title="Remaining tiles in draw pool">Pool <strong>${poolCount}</strong></span>
            </div>
            <div class="rummi-table-grid">
              ${tableSetsHtml}
              ${newSetZone}
            </div>
            ${tableEmptyHtml}
          </section>
          ${rightSeatHtml}
        </div>
        ${bottomSectionHtml}
      </div>`;
  }

  function handleClick(button, ctx) {
    latestCtx = ctx;
    const { state, online, notice, sendOnline, rerender, restartGame, seatDisplayName } = ctx;
    const viewerIdx = getViewerIndex(state, online);
    const turnKey = `${state.turnNumber}:${state.turn}`;
    const needsReveal = !online && !state.over && revealedTurnKey !== turnKey;
    const isMyTurn = online
      ? Boolean(online.room.ready && !state.over && state.turn === viewerIdx)
      : (!state.over && !needsReveal);

    if (button.dataset.rummiTile !== undefined) {
      if (Date.now() < suppressClickUntil) return;
      if (!isMyTurn) return;
      const tileId = Number(button.dataset.rummiTile);
      notice.textContent = '';
      if (selectedTileId === tileId) {
        selectedTileId = null;
        playSfx('tileClick');
      } else {
        selectedTileId = tileId;
        playSfx('tileClick');
      }
      rerender();
      return;
    }

    const act = button.dataset.rummiAct;
    if (!act) return;
    notice.textContent = '';

    if (act === 'restart') {
      playSfx('tileSwish');
      restartGame?.();
      return;
    }

    if (act === 'reveal') {
      revealedTurnKey = turnKey;
      playSfx('tileSwish');
      rerender();
      return;
    }

    if (act === 'sort-number' || act === 'sort-color') {
      sortMode = act === 'sort-number' ? 'number' : 'color';
      draftRack = sortRack(draftRack);
      playSfx('rackSort');
      rerender();
      return;
    }

    if (!isMyTurn) return;

    if (act === 'new-set') {
      if (selectedTileId === null) {
        notice.textContent = 'Select a tile first, or drag a tile here to start a new set.';
        return;
      }
      if (moveTileToSet(state, viewerIdx, selectedTileId, -1)) rerender();
      return;
    }

    if (act === 'place-set') {
      if (selectedTileId === null) return;
      const setIdx = Number(button.dataset.set);
      const side = button.dataset.side || 'end';
      if (moveTileToSet(state, viewerIdx, selectedTileId, setIdx, side)) rerender();
      return;
    }

    if (act === 'return-selected') {
      if (selectedTileId !== null && moveTileToRack(selectedTileId)) rerender();
      return;
    }

    if (act === 'undo') {
      const prev = undoStack.pop();
      if (prev) {
        draftTable = prev.table;
        draftRack = prev.rack;
        selectedTileId = null;
        playSfx('tileSwish');
        rerender();
      }
      return;
    }

    if (act === 'reset') {
      draftTable = cloneSets(state.table);
      draftRack = sortRack(state.racks[viewerIdx] || []);
      undoStack = [];
      selectedTileId = null;
      playSfx('tileSwish');
      rerender();
      return;
    }

    if (act === 'draw') {
      if (online) {
        sendOnline({ type: 'move', kind: 'draw' });
      } else {
        const err = drawTile(state, viewerIdx);
        if (err) {
          notice.textContent = err;
          playSfx('invalid');
        } else {
          if (state.lastAction?.tile) {
            notice.textContent = `${seatDisplayName(viewerIdx + 1)} drew ${formatTileName(state.lastAction.tile)}.`;
          }
          rerender();
        }
      }
      return;
    }

    if (act === 'commit') {
      const sets = draftTable.map((s) => s.map((t) => t.id));
      const check = validateTurn(state, viewerIdx, sets);
      if (!check.ok) {
        notice.textContent = check.error;
        playSfx('invalid');
        return;
      }
      if (online) {
        sendOnline({ type: 'move', kind: 'commit', sets });
      } else {
        const err = commitTurn(state, viewerIdx, sets);
        if (err) {
          notice.textContent = err;
          playSfx('invalid');
        } else {
          rerender();
        }
      }
    }
  }

  globalThis.RummikubUI = { render, handleClick, resetUiState };
})();
