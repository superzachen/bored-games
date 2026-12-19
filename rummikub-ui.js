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
  let dragTileId = null;
  let dndBoundArea = null;
  let latestCtx = null;

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  function playSfx(name) {
    globalThis.GameSfx?.play(name);
  }

  function resetUiState() {
    draftKey = null;
    draftTable = [];
    draftRack = [];
    rackTileIdsAtTurnStart = new Set();
    undoStack = [];
    selectedTileId = null;
    revealedTurnKey = null;
    dragTileId = null;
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

    // Prevent modifying untouched existing sets before initial meld.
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
    playSfx('tileClick');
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

  function tileHtml(tile, { selected = false, movable = false, fromRack = false, disabled = false, compact = false } = {}) {
    const colorClass = tile.joker ? `rummi-joker rummi-joker-${tile.color}` : `rummi-color-${tile.color}`;
    const label = tile.joker
      ? `${tile.color} joker`
      : `${tile.color} ${tile.number}`;
    const content = tile.joker
      ? '<span class="rummi-joker-face" aria-hidden="true">★</span><span class="rummi-joker-tag" aria-hidden="true">J</span>'
      : `<span class="rummi-num">${tile.number}</span><span class="rummi-pip" aria-hidden="true"></span>`;
    const cls = [
      'rummi-tile',
      colorClass,
      selected ? 'selected' : '',
      fromRack ? 'from-rack' : '',
      compact ? 'compact' : '',
    ].filter(Boolean).join(' ');

    if (disabled) {
      return `<span class="${cls}" aria-label="${escapeHtml(label)}">${content}</span>`;
    }
    return `<button type="button" class="${cls}" data-rummi-tile="${tile.id}" draggable="${movable ? 'true' : 'false'}" aria-label="${escapeHtml(label)}${selected ? ', selected' : ''}" aria-pressed="${selected}">${content}</button>`;
  }

  function formatLastAction(state, seatDisplayName) {
    const act = state.lastAction;
    if (!act) return 'Game started — first player to 30+ points opens the table.';
    const name = seatDisplayName(act.player + 1);
    if (act.type === 'draw') return `${name} drew a tile.`;
    if (act.type === 'pass') return `${name} passed (pool empty).`;
    if (act.type === 'play') {
      const meldNote = act.initialMeld ? ` (initial meld: ${act.initialMeld} pts)` : '';
      return `${name} played ${act.count} ${act.count === 1 ? 'tile' : 'tiles'}${meldNote}.`;
    }
    return '';
  }

  function bindDnd(area) {
    if (dndBoundArea === area) return;
    dndBoundArea = area;

    area.addEventListener('dragstart', (event) => {
      const btn = event.target.closest('[data-rummi-tile]');
      if (!btn || btn.getAttribute('draggable') !== 'true') return;
      dragTileId = Number(btn.dataset.rummiTile);
      event.dataTransfer?.setData('text/plain', String(dragTileId));
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      btn.classList.add('dragging');
    });

    area.addEventListener('dragend', () => {
      dragTileId = null;
      for (const el of area.querySelectorAll('.dragging, .drop-hover')) {
        el.classList.remove('dragging', 'drop-hover');
      }
    });

    area.addEventListener('dragover', (event) => {
      if (dragTileId === null) return;
      const target = event.target.closest('[data-rummi-drop-set], [data-rummi-drop-new], [data-rummi-drop-rack]');
      if (!target) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      for (const el of area.querySelectorAll('.drop-hover')) {
        if (el !== target) el.classList.remove('drop-hover');
      }
      target.classList.add('drop-hover');
    });

    area.addEventListener('dragleave', (event) => {
      const target = event.target.closest('[data-rummi-drop-set], [data-rummi-drop-new], [data-rummi-drop-rack]');
      if (target && !target.contains(event.relatedTarget)) {
        target.classList.remove('drop-hover');
      }
    });

    area.addEventListener('drop', (event) => {
      if (dragTileId === null || !latestCtx) return;
      const target = event.target.closest('[data-rummi-drop-set], [data-rummi-drop-new], [data-rummi-drop-rack]');
      if (!target) return;
      event.preventDefault();
      const tileId = dragTileId;
      dragTileId = null;
      for (const el of area.querySelectorAll('.dragging, .drop-hover')) {
        el.classList.remove('dragging', 'drop-hover');
      }
      const { state, online, notice, rerender } = latestCtx;
      const viewerIdx = getViewerIndex(state, online);
      notice.textContent = '';
      if (target.dataset.rummiDropNew !== undefined) {
        if (moveTileToSet(state, viewerIdx, tileId, -1)) rerender();
      } else if (target.dataset.rummiDropSet !== undefined) {
        const setIdx = Number(target.dataset.rummiDropSet);
        const side = target.dataset.rummiDropSide || 'end';
        if (moveTileToSet(state, viewerIdx, tileId, setIdx, side)) rerender();
      } else if (target.dataset.rummiDropRack !== undefined) {
        if (moveTileToRack(tileId)) rerender();
      }
    });
  }

  function render(ctx) {
    latestCtx = ctx;
    const { state, online, area, status, restart, players, seatDisplayName } = ctx;
    bindDnd(area);

    const viewerIdx = getViewerIndex(state, online);
    syncDraft(state, viewerIdx, online);

    const poolCount = getPoolCount(state);
    const turnKey = `${state.turnNumber}:${state.turn}`;
    const needsReveal = !online && !state.over && revealedTurnKey !== turnKey;
    const isMyTurn = online
      ? Boolean(online.room.ready && !state.over && state.turn === viewerIdx)
      : (!state.over && !needsReveal);

    if (online) {
      const { room } = online;
      const missing = room.players.filter((p) => !p).length;
      restart.textContent = state.over ? 'Rematch' : 'Restart';
      if (!room.ready) {
        status.textContent = `Waiting for ${missing} more ${missing === 1 ? 'player' : 'players'}… Share code ${room.code} or copy the invite link.`;
      } else if (state.over) {
        if (state.winner !== null) {
          status.textContent = state.winner === viewerIdx
            ? 'You win Rummikub!'
            : `${seatDisplayName(state.winner + 1)} wins Rummikub!`;
        } else {
          const namesList = state.winners.map((w) => seatDisplayName(w + 1)).join(' & ');
          status.textContent = `Blocked game — tie between ${namesList}!`;
        }
      } else if (isMyTurn) {
        status.textContent = state.melded[viewerIdx]
          ? 'Your turn — play tiles or rearrange the table, then commit.'
          : `Your turn — make a ${INITIAL_MELD_MIN}+ point initial meld, or draw a tile.`;
      } else {
        status.textContent = `Waiting for ${seatDisplayName(state.turn + 1)}…`;
      }
    } else {
      restart.textContent = 'Restart';
      if (state.over) {
        if (state.winner !== null) {
          status.textContent = `${seatDisplayName(state.winner + 1)} wins Rummikub!`;
        } else {
          const namesList = state.winners.map((w) => seatDisplayName(w + 1)).join(' & ');
          status.textContent = `Blocked game — tie between ${namesList}!`;
        }
      } else if (needsReveal) {
        status.textContent = `Pass device to ${seatDisplayName(state.turn + 1)}.`;
      } else {
        status.textContent = `${seatDisplayName(state.turn + 1)}’s turn${state.melded[viewerIdx] ? '' : ` · Needs ${INITIAL_MELD_MIN}+ pt initial meld`}`;
      }
    }

    const turnCheck = isMyTurn
      ? validateTurn(state, viewerIdx, draftTable.map((s) => s.map((t) => t.id)))
      : { ok: false };
    const draftMeldPts = isMyTurn ? computeDraftMeldPoints(state, viewerIdx) : null;
    const hasDraftChanges = undoStack.length > 0;

    // Top bar: local player selector + player strip + pool counter
    const localOptions = online ? '' : `
      <label class="player-option" for="rummi-players">Players
        <select id="rummi-players">${[2, 3, 4].map((c) => `<option value="${c}"${c === players ? ' selected' : ''}>${c}</option>`).join('')}</select>
      </label>`;

    const playerStrip = Array.from({ length: state.playerCount }, (_, i) => {
      const active = !state.over && state.turn === i;
      const isWinner = state.over && state.winners.includes(i);
      const count = (i === viewerIdx && isMyTurn) ? draftRack.length : getRackCount(state, i);
      const meldedTag = state.melded[i] ? '✓ Melded' : '30pt needed';
      const youTag = online && i === viewerIdx ? ' (you)' : '';
      return `
        <div class="rummi-player${active ? ' active' : ''}${isWinner ? ' winner' : ''}">
          <span class="room-dot room-dot-words-${i + 1}" aria-hidden="true"></span>
          <strong>${escapeHtml(seatDisplayName(i + 1))}${youTag}</strong>
          <span class="rummi-player-count">${count} ${count === 1 ? 'tile' : 'tiles'}</span>
          <span class="rummi-player-meld${state.melded[i] ? ' done' : ''}">${meldedTag}</span>
        </div>`;
    }).join('');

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
      const statusBadge = res.valid
        ? `<span class="rummi-set-badge valid">${res.kind === 'run' ? 'Run' : 'Group'} · ${res.points}pt</span>`
        : `<span class="rummi-set-badge invalid">${escapeHtml(res.reason)}</span>`;

      return `
        <div class="rummi-set${res.valid ? ' is-valid' : ' is-invalid'}${lockedForPreMeld ? ' is-locked' : ''}" ${canDropHere ? `data-rummi-drop-set="${idx}"` : ''}>
          <div class="rummi-set-tiles">
            ${showInsertSlots ? `<button type="button" class="rummi-slot-btn" data-rummi-act="place-set" data-set="${idx}" data-side="start" aria-label="Insert at start of set ${idx + 1}">+</button>` : ''}
            ${tilesHtml}
            ${showInsertSlots ? `<button type="button" class="rummi-slot-btn" data-rummi-act="place-set" data-set="${idx}" data-side="end" aria-label="Insert at end of set ${idx + 1}">+</button>` : ''}
          </div>
          <div class="rummi-set-meta">${statusBadge}</div>
        </div>`;
    }).join('');

    const newSetZone = isMyTurn ? `
      <button type="button" class="rummi-new-set${selectedTileId !== null ? ' ready' : ''}" data-rummi-act="new-set" data-rummi-drop-new="1">
        <span class="rummi-new-set-plus" aria-hidden="true">+</span>
        <span>${selectedTileId !== null ? 'Place in new set' : 'New set (click tile or drag here)'}</span>
      </button>` : '';

    const tableEmptyHtml = displayTable.length === 0 && !isMyTurn
      ? '<p class="rummi-table-empty">No sets on the table yet. First meld needs 30+ points.</p>'
      : '';

    const meldPill = (isMyTurn && draftMeldPts !== null)
      ? `<span class="rummi-meld-pill${draftMeldPts >= INITIAL_MELD_MIN ? ' met' : ''}">Initial meld: <strong>${draftMeldPts}</strong> / ${INITIAL_MELD_MIN} pts</span>`
      : '';

    const selectedOnTableFromRack = isMyTurn && selectedTileId !== null && rackTileIdsAtTurnStart.has(selectedTileId)
      && findTileLocation(selectedTileId)?.where === 'table';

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
      bottomSectionHtml = `<section class="rummi-scoreboard" aria-label="Final scores"><h3>Final Scores</h3>${rows}</section>`;
    } else if (needsReveal) {
      bottomSectionHtml = `
        <section class="rummi-privacy" aria-label="Pass device">
          <p>Pass the device to <strong>${escapeHtml(seatDisplayName(state.turn + 1))}</strong> so nobody peeks at their rack.</p>
          <button type="button" class="button button-primary" data-rummi-act="reveal">Reveal ${escapeHtml(seatDisplayName(state.turn + 1))}’s rack</button>
        </section>`;
    } else {
      const rackTiles = isMyTurn ? draftRack : sortRack(state.racks[viewerIdx] || []);
      const rackHtml = rackTiles.length
        ? rackTiles.map((tile) => tileHtml(tile, {
          selected: selectedTileId === tile.id,
          movable: isMyTurn,
          disabled: !isMyTurn,
        })).join('')
        : '<span class="rummi-cleared">All tiles placed! Click Commit turn to win!</span>';

      const drawLabel = poolCount > 0 ? `Draw tile (${poolCount})` : 'Pass turn';
      bottomSectionHtml = `
        <section class="rummi-rack-panel" data-rummi-drop-rack="1" aria-label="Your rack">
          <div class="rummi-rack-head">
            <div class="rummi-rack-title">
              <strong>${online ? 'Your rack' : `${escapeHtml(seatDisplayName(viewerIdx + 1))}’s rack`}</strong>
              <span>(${rackTiles.length} ${rackTiles.length === 1 ? 'tile' : 'tiles'})</span>
              ${meldPill}
            </div>
            <div class="rummi-rack-tools">
              <button type="button" class="button button-outline rummi-mini-btn${sortMode === 'number' ? ' active' : ''}" data-rummi-act="sort-number">Sort 123</button>
              <button type="button" class="button button-outline rummi-mini-btn${sortMode === 'color' ? ' active' : ''}" data-rummi-act="sort-color">Sort Color</button>
              ${selectedOnTableFromRack ? '<button type="button" class="button button-outline rummi-mini-btn" data-rummi-act="return-selected">↩ Return tile</button>' : ''}
            </div>
          </div>
          <div class="rummi-rack-tiles">${rackHtml}</div>
          <div class="rummi-actions">
            <button type="button" class="button button-primary" data-rummi-act="commit" ${isMyTurn && turnCheck.ok ? '' : 'disabled'}>Commit turn</button>
            <button type="button" class="button button-outline" data-rummi-act="draw" ${isMyTurn ? '' : 'disabled'}>${drawLabel}</button>
            <button type="button" class="button button-outline" data-rummi-act="undo" ${isMyTurn && hasDraftChanges ? '' : 'disabled'}>Undo</button>
            <button type="button" class="button button-outline" data-rummi-act="reset" ${isMyTurn && hasDraftChanges ? '' : 'disabled'}>Reset turn</button>
          </div>
        </section>`;
    }

    area.innerHTML = `
      <div class="rummi-wrap">
        <div class="rummi-topbar">
          <div class="rummi-players">${playerStrip}</div>
          <div class="rummi-meta-right">
            <span class="rummi-pool-pill" title="Remaining tiles in draw pool">Pool: <strong>${poolCount}</strong></span>
            ${localOptions}
          </div>
        </div>
        <p class="rummi-log">${escapeHtml(formatLastAction(state, seatDisplayName))}</p>
        <section class="rummi-table" aria-label="Shared table">
          <div class="rummi-table-grid">
            ${tableSetsHtml}
            ${newSetZone}
          </div>
          ${tableEmptyHtml}
        </section>
        ${bottomSectionHtml}
      </div>`;
  }

  function handleClick(button, ctx) {
    latestCtx = ctx;
    const { state, online, notice, sendOnline, rerender } = ctx;
    const viewerIdx = getViewerIndex(state, online);
    const turnKey = `${state.turnNumber}:${state.turn}`;
    const needsReveal = !online && !state.over && revealedTurnKey !== turnKey;
    const isMyTurn = online
      ? Boolean(online.room.ready && !state.over && state.turn === viewerIdx)
      : (!state.over && !needsReveal);

    if (button.dataset.rummiTile !== undefined) {
      if (!isMyTurn) return;
      const tileId = Number(button.dataset.rummiTile);
      notice.textContent = '';
      if (selectedTileId === tileId) {
        selectedTileId = null;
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

    if (act === 'reveal') {
      revealedTurnKey = turnKey;
      playSfx('uiTap');
      rerender();
      return;
    }

    if (act === 'sort-number' || act === 'sort-color') {
      sortMode = act === 'sort-number' ? 'number' : 'color';
      draftRack = sortRack(draftRack);
      playSfx('uiTap');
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
        playSfx('tileClick');
        rerender();
      }
      return;
    }

    if (act === 'reset') {
      draftTable = cloneSets(state.table);
      draftRack = sortRack(state.racks[viewerIdx] || []);
      undoStack = [];
      selectedTileId = null;
      playSfx('tileClick');
      rerender();
      return;
    }

    if (act === 'draw') {
      if (online) {
        sendOnline({ type: 'move', kind: 'draw' });
        playSfx('tileDraw');
      } else {
        const err = drawTile(state, viewerIdx);
        if (err) {
          notice.textContent = err;
          playSfx('invalid');
        } else {
          playSfx(state.over ? 'win' : 'tileDraw');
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
      const wasFirstMeld = !state.melded[viewerIdx];
      if (online) {
        sendOnline({ type: 'move', kind: 'commit', sets });
        playSfx(wasFirstMeld ? 'meldSuccess' : 'tilePlace');
      } else {
        const err = commitTurn(state, viewerIdx, sets);
        if (err) {
          notice.textContent = err;
          playSfx('invalid');
        } else {
          playSfx(state.over ? 'win' : (wasFirstMeld ? 'meldSuccess' : 'tilePlace'));
          rerender();
        }
      }
    }
  }

  globalThis.RummikubUI = { render, handleClick, resetUiState };
})();
