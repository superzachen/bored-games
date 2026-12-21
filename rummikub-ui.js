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
  let view, latestCtx, previous, privateDraw;
  const drawn = new Map();
  const playSfx = name => globalThis.GameSfx?.play(name);

  function resetUiState() {
    view?.destroy();
    view = latestCtx = previous = privateDraw = null;
    draftKey = revealedTurnKey = selectedTileId = null;
    draftTable = [];
    draftRack = [];
    undoStack = [];
    drawn.clear();
    rackTileIdsAtTurnStart.clear();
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
    const key = `${online ? 'on' : 'off'}:${state.turnNumber}:${state.turn}:${viewerIdx}:${state.table.length}:${rack.map(t => t.id).join(',')}:${poolCount}:${state.over}`;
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

  function moveTileToSet(state, viewerIdx, tileId, targetSetIdx, insertAt = 'end') {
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

    if (loc.where === 'table' && loc.setIndex === targetSetIdx && draftTable[targetSetIdx].length === 1) return false;

    const sameSet = loc.where === 'table' && loc.setIndex === targetSetIdx;
    let targetIndex = null;
    if (targetSetIdx >= 0 && targetSetIdx < draftTable.length) {
      const len = draftTable[targetSetIdx].length;
      if (typeof insertAt === 'number' && Number.isFinite(insertAt)) {
        targetIndex = Math.max(0, Math.min(len, Math.floor(insertAt)));
      } else if (insertAt === 'start') {
        targetIndex = 0;
      } else {
        targetIndex = len;
      }
      if (sameSet) {
        if (targetIndex === loc.tileIndex || targetIndex === loc.tileIndex + 1) return false;
        if (loc.tileIndex < targetIndex) targetIndex -= 1;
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
    } else if (targetIndex !== null) {
      draftTable[targetSetIdx].splice(Math.max(0, Math.min(draftTable[targetSetIdx].length, targetIndex)), 0, tile);
    } else if (insertAt === 'start') {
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
    if (tile.joker) {
      if (tile.jokerKind === 'double') return 'Double Joker';
      if (tile.jokerKind === 'color') return 'Color Change Joker';
      if (tile.jokerKind === 'mirror') return 'Mirror Joker';
      return `${tile.color[0].toUpperCase()}${tile.color.slice(1)} Joker`;
    }
    return `${tile.color[0].toUpperCase()}${tile.color.slice(1)} ${tile.number}`;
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


  function updateTurn(state, online, viewer) {
    const act = state.lastAction;
    if (previous && state.turnNumber < previous.number) {
      drawn.clear();
      privateDraw = null;
      draftKey = null;
    }
    if (previous && !previous.over && (state.over || state.turnNumber > previous.number)) {
      if (state.over) playSfx('win');
      else if (act?.type === 'play') playSfx(act.initialMeld ? 'meldSuccess' : 'turnCommit');
      else playSfx(act?.type === 'draw' ? 'tileDraw' : 'turnEnd');
    }
    if (act && (!previous || previous.number !== state.turnNumber || previous.over !== state.over)) {
      drawn.delete(act.player);
      if (act.type === 'draw' && act.tile && (!online || act.player === viewer)) {
        drawn.set(act.player, act.tile);
        if (!online) privateDraw = act.tile;
      }
    }
    previous = { number: state.turnNumber, over: state.over };
  }

  function render(ctx) {
    latestCtx = ctx;
    const { state, online, seatDisplayName, canvas } = ctx;
    const viewer = getViewerIndex(state, online);
    updateTurn(state, online, viewer);
    syncDraft(state, viewer, online);
    const turnKey = state.turnNumber + ':' + state.turn;
    const curtain = !online && !state.over && revealedTurnKey !== turnKey;
    const connection = online?.connection;
    const ready = !connection && (!online || online.room.ready);
    const mine = ready && !state.over && !curtain && viewer === state.turn;
    const name = i => seatDisplayName(i + 1);
    const seats = state.racks.map((rack, i) => ({
      name: name(i), count: getRackCount(state, i), melded: state.melded[i],
      waiting: online && !online.room.players[i], offline: online && !online.room.players[i]?.connected,
      active: ready && state.turn === i && !state.over,
      winner: state.winners.includes(i), score: state.scores?.[i],
      tiles: state.over ? rack : null, penalty: state.over ? rackPenalty(rack) : null,
    }));
    const ids = draftTable.map(set => set.map(t => t.id));
    const check = mine ? validateTurn(state, viewer, ids) : { ok: false };
    const fresh = drawn.get(viewer);
    const status = connection === 'offline' ? 'Disconnected' : connection ? 'Reconnecting…'
      : !ready ? 'Waiting for players…' : mine ? 'Your turn' : name(state.turn) + '’s turn';
    const meld = computeDraftMeldPoints(state, viewer);

    function act(action, id, index, side) {
      if (online?.connection) {
        if (action === 'retry' && online.connection === 'offline') ctx.retry();
        return;
      }
      ctx.notice.textContent = '';
      if (action === 'rematch' && state.over) return ctx.restartGame();
      if (action === 'players' && !online && state.turnNumber === 1) return ctx.changePlayers(id);
      if (action === 'pass-device') privateDraw = null;
      if (action === 'reveal' && curtain && !privateDraw) {
        revealedTurnKey = turnKey;
        playSfx('tileSwish');
      }
      if (action === 'sort') {
        sortMode = sortMode === 'number' ? 'color' : 'number';
        draftRack = sortRack(draftRack);
        playSfx('rackSort');
      }
      if (mine) {
        switch (action) {
          case 'select':
            selectedTileId = selectedTileId === id ? null : id;
            playSfx('tileClick');
            break;
          case 'place':
            if (id != null) moveTileToSet(state, viewer, id, index, side);
            else ctx.notice.textContent = 'Select a tile first or drag it onto the table.';
            break;
          case 'return':
            moveTileToRack(id);
            break;
          case 'undo': {
            const snapshot = undoStack.pop();
            if (snapshot) {
              draftTable = snapshot.table;
              draftRack = snapshot.rack;
              selectedTileId = null;
              playSfx('tileSwish');
            }
            break;
          }
          case 'reset':
            draftKey = null;
            playSfx('tileSwish');
            break;
          case 'draw':
          case 'commit': {
            if (action === 'commit' && !check.ok) {
              ctx.notice.textContent = check.error;
              playSfx('invalid');
              break;
            }
            if (online) {
              ctx.sendOnline({ type: 'move', kind: action, sets: action === 'commit' ? ids : undefined });
              return;
            }
            const error = action === 'draw' ? drawTile(state, viewer) : commitTurn(state, viewer, ids);
            if (error) ctx.notice.textContent = error;
            break;
          }
        }
      }
      ctx.rerender();
    }

    view ??= RummikubCanvas.create(canvas);
    view.update({
      act, turnKey, seats, viewer, mine, status, curtain, privateDraw, connection,
      code: online?.code, exit: ctx.exitGame, fullscreen: ctx.toggleFullscreen,
      notice: ctx.notice, canChoose: !online && state.turnNumber === 1 && !undoStack.length,
      pool: getPoolCount(state), over: state.over, sortMode,
      last: formatLastAction(state, seatDisplayName, viewer),
      fresh, tileName: formatTileName,
      selected: selectedTileId, changed: undoStack.length > 0, valid: check.ok,
      meld: meld === null ? 'Melded' : 'Meld ' + meld + '/' + INITIAL_MELD_MIN,
      table: draftTable.map(tiles => ({ tiles, result: validateSet(tiles),
        locked: !state.melded[viewer] && tiles.some(t => !rackTileIdsAtTurnStart.has(t.id)) })),
      rack: curtain ? [] : draftRack,
    });
  }

  globalThis.RummikubUI = { render, resetUiState, repaint: () => view?.request() };
})();
